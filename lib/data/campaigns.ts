import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import type { HamrahiMedia, HamrahiSummary, HamrahiSupportPackage } from "@/lib/ravaj-hamrahi";
import { prisma } from "@/lib/db/prisma";
import { dbDiscussionLikeInfo, resolveUserName } from "@/lib/data/products";
import { dbCreateNotification } from "@/lib/data/notifications";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { calculateEndAt, normalizeRewardKind, rewardNeedsShipping } from "@/lib/campaign-finance";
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

export const PUBLIC_CAMPAIGN_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

type JsonRecord = Record<string, unknown>;
type CampaignRow = Prisma.CampaignGetPayload<{ include: { creator: { select: { name: true; avatar: true; creator: { select: { verification: true; status: true } } } }; rewardTiers: true } }>;
type PaymentSignal = { campaignId: string | null; userId: string | null; amount: number; createdAt: Date; metadata?: Prisma.JsonValue | null; user?: { name: string | null } | null };
type CampaignLinkedItems = Pick<HamrahiSummary, "linkedNeed" | "linkedProduct">;

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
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

function normalizeCampaignMedia(value: unknown, coverImage?: string | null, videoUrl?: string | null, videoPosterUrl?: string | null): HamrahiMedia[] {
  const rows = Array.isArray(value) ? value : [];
  const items = rows
    .map((raw, index): HamrahiMedia | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const type = cleanText(item.type) === "video" ? "video" : "image";
      const src = cleanText(item.src ?? item.url ?? item.publicUrl);
      if (!src) return null;
      const title = cleanText(item.title) || (type === "video" ? "ویدیو معرفی" : `تصویر ${index + 1}`);
      return {
        id: cleanText(item.id) || `${type}-${index + 1}`,
        type,
        src,
        poster: cleanText(item.poster ?? item.posterUrl) || undefined,
        title,
        alt: cleanText(item.alt ?? item.altText) || title,
        duration: cleanText(item.duration) || undefined,
      };
    })
    .filter((item): item is HamrahiMedia => item !== null);

  const cover = cleanText(coverImage);
  if (cover && !items.some((item) => item.src === cover)) {
    items.unshift({ id: "cover", type: "image", src: cover, title: "تصویر کاور", alt: "تصویر کاور همراهی" });
  }
  const video = cleanText(videoUrl);
  if (video && !items.some((item) => item.src === video)) {
    items.push({
      id: "intro-video",
      type: "video",
      src: video,
      poster: cleanText(videoPosterUrl || cover) || undefined,
      title: "ویدیو معرفی",
      alt: "ویدیو معرفی همراهی",
    });
  }
  return items;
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
      };
    })
    .filter((item): item is HamrahiSupportPackage => item !== null);
}

function paymentAggregate(rows: PaymentSignal[]) {
  let collected = 0;
  let guests = 0;
  const users = new Set<string>();
  for (const row of rows) {
    collected += Math.max(0, row.amount);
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
  const [needs, products] = await Promise.all([
    needIds.length
      ? prisma.need.findMany({ where: { id: { in: needIds } }, select: { id: true, slug: true, title: true, description: true, status: true, metadata: true } })
      : Promise.resolve([]),
    productIds.length
      ? prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, slug: true, title: true, tagline: true, coverImage: true, status: true, metadata: true } })
      : Promise.resolve([]),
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

async function buildHamrahi(c: CampaignRow, successfulPayments?: PaymentSignal[], preloadedLinked?: CampaignLinkedItems): Promise<HamrahiSummary> {
  const meta = asJsonRecord(c.metadata);
  const payments = successfulPayments ?? await prisma.payment.findMany({
    where: { campaignId: c.id, status: PaymentStatus.success },
    select: { campaignId: true, userId: true, amount: true, createdAt: true, metadata: true },
  });
  const aggregate = paymentAggregate(payments);
  const ownerName = cleanText(c.creator?.name) || cleanText(meta.maker) || "تیم سازنده";
  const ownerAvatar = cleanText(c.creator?.avatar);
  const image = cleanText(meta.image ?? meta.coverImage ?? meta.cover);
  const gallery = normalizeCampaignMedia(meta.gallery, image, cleanText(meta.videoUrl), cleanText(meta.videoPosterUrl));
  const normalizedRewards = c.rewardTiers.length
    ? c.rewardTiers.map((reward) => ({ id: reward.id, title: reward.title, minAmount: reward.amount, description: reward.description, delivery: reward.deliveryEstimate, limit: reward.capacity, kind: reward.kind, requiresShipping: reward.requiresShipping }))
    : (c.rewards ?? meta.rewards);
  const supportPackages = normalizeCampaignPackages(normalizedRewards, rewardReservationCounts(payments));
  const dates = campaignDates(c, meta);
  const linked = preloadedLinked ?? await linkedItemsForCampaign(c);
  const campaignType = normalizeCampaignType(meta.campaignType);
  const stage = normalizeCampaignStage(meta.stage);
  const minPledge = parseCampaignAmount(meta.minPledge);

  return {
    id: Number(meta.id) || 0,
    slug: c.slug,
    title: c.title,
    subtitle: c.summary ?? cleanText(meta.subtitle),
    description: c.description ?? c.summary ?? c.title,
    category: normalizeCampaignCategory(meta.category),
    stage: campaignStageLabel(stage),
    gift: cleanText(meta.gift) || supportPackages[0]?.title || "",
    badges: Array.isArray(meta.badges) ? meta.badges.map(cleanText).filter(Boolean).slice(0, 5) : [],
    image,
    tone: "shop",
    maker: ownerName,
    makerRole: cleanText(meta.makerRole) || "سازنده همراهی",
    avatar: ownerName.slice(0, 1),
    ownerAvatar: ownerAvatar || undefined,
    collected: aggregate.collected,
    goal: Math.max(0, c.targetAmount ?? 0),
    companions: aggregate.companions,
    daysLeft: dates.daysLeft,
    createdAt: c.createdAt.toISOString(),
    verified: c.creator?.creator?.verification === "verified" && ["approved", "active"].includes(c.creator.creator.status),
    gallery,
    videoUrl: cleanText(meta.videoUrl) || undefined,
    videoPosterUrl: cleanText(meta.videoPosterUrl) || undefined,
    supportPackages,
    campaignType: campaignTypeLabel(campaignType),
    fundingModel: campaignFundingLabel(c.fundingModel || meta.fundingModel),
    minPledge: minPledge || undefined,
    paymentEnabled: c.paymentEnabled && c.lifecycleStatus === "active" && dates.endsAt.getTime() > Date.now(),
    refundPolicy: c.refundPolicy || undefined,
    whyNow: cleanText(meta.whyNow) || undefined,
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

const campaignOwnerInclude = { creator: { select: { name: true, avatar: true, creator: { select: { verification: true, status: true } } } }, rewardTiers: { where: { active: true }, orderBy: { sortOrder: "asc" } } } satisfies Prisma.CampaignInclude;

export async function dbListHamrahi(): Promise<HamrahiSummary[]> {
  const rows = await prisma.campaign.findMany({
    where: { status: { in: PUBLIC_CAMPAIGN_STATUSES }, lifecycleStatus: { in: ["active", "successful", "ended"] } },
    orderBy: { createdAt: "desc" },
    include: campaignOwnerInclude,
    take: 200,
  });
  if (!rows.length) return [];
  const payments = await prisma.payment.findMany({
    where: { campaignId: { in: rows.map((row) => row.id) }, status: PaymentStatus.success },
    select: { campaignId: true, userId: true, amount: true, createdAt: true, metadata: true },
  });
  const byCampaign = new Map<string, PaymentSignal[]>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    const list = byCampaign.get(payment.campaignId) ?? [];
    list.push(payment);
    byCampaign.set(payment.campaignId, list);
  }
  const linkedByCampaign = await linkedItemsForCampaigns(rows);
  return Promise.all(rows.map((row) => buildHamrahi(row, byCampaign.get(row.id) ?? [], linkedByCampaign.get(row.id))));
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
};

export async function dbListHamrahiPage(query: CampaignListQuery) {
  const page = Math.max(1, Math.trunc(query.page || 1));
  const limit = Math.min(48, Math.max(1, Math.trunc(query.limit || 12)));
  const offset = (page - 1) * limit;
  const conditions: Prisma.Sql[] = [
    Prisma.sql`c."status"::text IN ('approved', 'published')`,
    Prisma.sql`c."lifecycleStatus" IN ('active', 'successful', 'ended')`,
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
  if (query.quick === "closest") conditions.push(Prisma.sql`COALESCE(c."targetAmount", 0) > 0 AND c."currentAmount" * 100 >= c."targetAmount" * 75`);
  if (query.quick === "fresh") conditions.push(Prisma.sql`COALESCE(c."publishedAt", c."createdAt") >= NOW() - INTERVAL '14 days'`);
  if (query.quick === "ending") conditions.push(Prisma.sql`c."endAt" > NOW() AND c."endAt" <= NOW() + INTERVAL '4 days'`);
  if (query.quick === "demo") conditions.push(Prisma.sql`(COALESCE(c."metadata"->>'videoUrl', '') <> '' OR COALESCE(c."metadata"->>'stage', '') IN ('demo', 'beta', 'mvp'))`);
  if (query.quick === "verified") conditions.push(Prisma.sql`cr."verification" = 'verified' AND cr."status" IN ('approved', 'active')`);
  const where = Prisma.join(conditions, " AND ");
  const order = query.sort === "closest"
    ? Prisma.sql`(c."currentAmount"::numeric / GREATEST(COALESCE(c."targetAmount", 0), 1)) DESC, c."updatedAt" DESC`
    : query.sort === "funded"
      ? Prisma.sql`c."currentAmount" DESC, c."updatedAt" DESC`
      : query.sort === "supporters"
        ? Prisma.sql`c."supporterCount" DESC, c."updatedAt" DESC`
        : query.sort === "newest"
          ? Prisma.sql`COALESCE(c."publishedAt", c."createdAt") DESC`
          : Prisma.sql`((c."currentAmount"::numeric / GREATEST(COALESCE(c."targetAmount", 0), 1)) * 8 + c."supporterCount" * 0.1) DESC, c."updatedAt" DESC`;

  const [idRows, countRows] = await Promise.all([
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT c."id" FROM "campaigns" c
      LEFT JOIN "users" u ON u."id" = c."creatorId"
      LEFT JOIN "creators" cr ON cr."userId" = u."id"
      WHERE ${where}
      ORDER BY ${order}
      LIMIT ${limit} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS "count" FROM "campaigns" c
      LEFT JOIN "users" u ON u."id" = c."creatorId"
      LEFT JOIN "creators" cr ON cr."userId" = u."id"
      WHERE ${where}
    `),
  ]);
  const ids = idRows.map((row) => row.id);
  if (!ids.length) {
    const emptyTotal = countRows[0]?.count ? Number(countRows[0].count) : 0;
    return { items: [] as HamrahiSummary[], total: emptyTotal, page, limit, pages: Math.max(1, Math.ceil(emptyTotal / limit)) };
  }
  const rows = await prisma.campaign.findMany({ where: { id: { in: ids } }, include: campaignOwnerInclude });
  const rowById = new Map(rows.map((row) => [row.id, row] as const));
  const orderedRows = ids.flatMap((id) => rowById.get(id) ? [rowById.get(id)!] : []);
  const payments = await prisma.payment.findMany({ where: { campaignId: { in: ids }, status: PaymentStatus.success }, select: { campaignId: true, userId: true, amount: true, createdAt: true, metadata: true } });
  const paymentByCampaign = new Map<string, PaymentSignal[]>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    const list = paymentByCampaign.get(payment.campaignId) ?? [];
    list.push(payment);
    paymentByCampaign.set(payment.campaignId, list);
  }
  const linked = await linkedItemsForCampaigns(orderedRows);
  const items = await Promise.all(orderedRows.map((row) => buildHamrahi(row, paymentByCampaign.get(row.id) ?? [], linked.get(row.id))));
  const total = countRows[0]?.count ? Number(countRows[0].count) : 0;
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function dbGetHamrahiBySlug(rawSlug: string): Promise<HamrahiSummary | null> {
  const slug = decodeSlug(rawSlug);
  const campaign = await prisma.campaign.findUnique({ where: { slug }, include: campaignOwnerInclude });
  if (!campaign || !isPublicCampaignStatus(campaign.status) || !["active", "successful", "ended"].includes(campaign.lifecycleStatus)) return null;
  return buildHamrahi(campaign);
}

export async function dbCanViewCampaign(slug: string, userId?: string | null): Promise<boolean> {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { status: true, creatorId: true } });
  return Boolean(campaign && (isPublicCampaignStatus(campaign.status) || (userId && campaign.creatorId === userId)));
}

export type CampaignSubmission = {
  title: string;
  slug?: string;
  subtitle?: string;
  summary?: string;
  description?: string;
  category?: string;
  stage?: string;
  gift?: string;
  image?: string;
  gallery?: HamrahiMedia[];
  videoUrl?: string;
  videoPosterUrl?: string;
  durationDays?: number;
  campaignType?: string;
  fundingModel?: string;
  whyNow?: string;
  risks?: string;
  type?: string;
  targetAmount?: number;
  minPledge?: number;
  feePercent?: number;
  refundPolicy?: string;
  deliveryDate?: string;
  rewards?: unknown;
  milestones?: unknown;
  productId?: string;
  productSlug?: string;
  needId?: string;
  needSlug?: string;
  bankAccountIban?: string;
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

async function resolveCampaignConnections(input: Pick<CampaignSubmission, "needId" | "needSlug" | "productId" | "productSlug">, creatorId?: string) {
  let needId = cleanText(input.needId) || null;
  let productId = cleanText(input.productId) || null;
  const needSlug = cleanText(input.needSlug);
  const productSlug = cleanText(input.productSlug);

  if (needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: decodeSlug(needSlug) }, select: { id: true, status: true, metadata: true } });
    const meta = asJsonRecord(need?.metadata);
    if (!need || !isPublicCampaignStatus(need.status) || meta.allowPublic === false) throw new Error("نیاز انتخاب‌شده معتبر یا منتشرشده نیست.");
    needId = need.id;
  } else if (needId) {
    const need = await prisma.need.findUnique({ where: { id: needId }, select: { status: true, metadata: true } });
    const meta = asJsonRecord(need?.metadata);
    if (!need || !isPublicCampaignStatus(need.status) || meta.allowPublic === false) throw new Error("نیاز انتخاب‌شده معتبر یا منتشرشده نیست.");
  }

  if (productSlug) {
    const product = await prisma.product.findUnique({ where: { slug: decodeSlug(productSlug) }, select: { id: true, creatorId: true, status: true } });
    if (!product || !isPublicCampaignStatus(product.status)) throw new Error("محصول انتخاب‌شده معتبر یا منتشرشده نیست.");
    if (creatorId && product.creatorId !== creatorId) throw new Error("فقط محصولی که متعلق به خودت است قابل اتصال است.");
    productId = product.id;
  } else if (productId) {
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { creatorId: true, status: true } });
    if (!product || !isPublicCampaignStatus(product.status)) throw new Error("محصول انتخاب‌شده معتبر یا منتشرشده نیست.");
    if (creatorId && product.creatorId !== creatorId) throw new Error("فقط محصولی که متعلق به خودت است قابل اتصال است.");
  }

  return { needId, productId };
}

function validateCampaign(input: CampaignSubmission, requireIban = true) {
  const title = cleanText(input.title);
  const description = cleanText(input.description ?? input.summary);
  const targetAmount = parseCampaignAmount(input.targetAmount);
  const minPledge = parseCampaignAmount(input.minPledge);
  const iban = normalizeIranIban(input.bankAccountIban);
  if (title.length < 4) throw new Error("عنوان همراهی باید حداقل ۴ نویسه باشد.");
  if (description.length < 30) throw new Error("شرح همراهی باید حداقل ۳۰ نویسه باشد.");
  if (targetAmount <= 0) throw new Error("هدف مالی معتبر وارد کن.");
  if (minPledge <= 0) throw new Error("حداقل مبلغ همراهی را وارد کن.");
  if (minPledge > targetAmount) throw new Error("حداقل همراهی نمی‌تواند از هدف مالی بیشتر باشد.");
  if (requireIban && !isValidIranIban(iban)) throw new Error("شماره شبای معتبر ۲۶ کاراکتری وارد کن.");
  return { title, description, targetAmount, minPledge, iban };
}


function campaignDateOrNull(value: unknown, requireFuture = false): Date | null {
  const raw = cleanText(value);
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new Error("تاریخ تحویل معتبر نیست.");
  if (requireFuture) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date.getTime() < today.getTime()) throw new Error("تاریخ تحویل نمی‌تواند در گذشته باشد.");
  }
  return date;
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
export async function dbCreateCampaign(input: CampaignSubmission, creator?: string | { id: string; name?: string | null }) {
  const creatorId = typeof creator === "string" ? creator : creator?.id;
  const creatorName = (typeof creator === "object" ? creator?.name : null) || "سازنده رواج";
  const valid = validateCampaign(input, true);
  const connections = await resolveCampaignConnections(input, creatorId);
  const slug = await uniqueSlug(slugify(cleanText(input.slug) || valid.title));
  const gallery = normalizeCampaignMedia(input.gallery, input.image, input.videoUrl, input.videoPosterUrl);
  const rewards = normalizeRewardStorage(input.rewards);
  if (!cleanText(input.category)) throw new Error("دسته‌بندی همراهی را انتخاب کن.");
  if (!cleanText(input.gift) && !rewards.length) throw new Error("حداقل یک هدیه یا مزیت برای همراهی تعریف کن.");
  const durationDays = normalizeCampaignDuration(input.durationDays);
  const category = normalizeCampaignCategory(input.category);
  const stage = normalizeCampaignStage(input.stage);
  const campaignType = normalizeCampaignType(input.campaignType);
  const fundingModel = normalizeFundingModel(input.fundingModel);
  const createdAt = new Date();
  const endAt = calculateEndAt(createdAt, durationDays);
  const deliveryDate = campaignDateOrNull(input.deliveryDate, true);
  if (deliveryDate && deliveryDate < endAt) throw new Error("تاریخ تحویل باید بعد از پایان همراهی باشد.");

  return prisma.campaign.create({
    data: {
      slug,
      title: valid.title,
      summary: cleanText(input.subtitle ?? input.summary) || null,
      description: valid.description,
      type: "hamrahi",
      status: ReviewStatus.pending_review,
      lifecycleStatus: "pending_review",
      fundingModel,
      fundStatus: "collecting",
      endAt,
      creatorId: creatorId ?? null,
      productId: connections.productId,
      needId: connections.needId,
      targetAmount: valid.targetAmount,
      feePercent: Math.min(100, Math.max(0, Number(input.feePercent) || 0)),
      paymentEnabled: false,
      refundPolicy: cleanText(input.refundPolicy) || null,
      deliveryDate,
      rewards: rewards.length ? (rewards as Prisma.InputJsonValue) : Prisma.JsonNull,
      milestones: input.milestones ? (input.milestones as Prisma.InputJsonValue) : Prisma.JsonNull,
      metadata: {
        _kind: "hamrahi",
        category,
        stage,
        campaignType,
        fundingModel,
        gift: cleanText(input.gift),
        image: cleanText(input.image),
        gallery,
        videoUrl: cleanText(input.videoUrl),
        videoPosterUrl: cleanText(input.videoPosterUrl),
        durationDays,
        minPledge: valid.minPledge,
        whyNow: cleanText(input.whyNow),
        risks: cleanText(input.risks),
        bankAccountIban: valid.iban,
        maker: creatorName,
        makerRole: "سازنده همراهی",
      } as Prisma.InputJsonValue,
      rewardTiers: {
        create: rewards.map((reward, index) => ({
          legacyId: reward.id,
          title: reward.title,
          description: reward.description || null,
          kind: reward.kind,
          amount: reward.minAmount,
          capacity: reward.limit,
          sortOrder: index,
          deliveryEstimate: reward.delivery || null,
          requiresShipping: reward.requiresShipping,
          addressRequired: reward.addressRequired,
        })),
      },
    },
  });
}

function normalizeRewardStorage(value: unknown) {
  const rows = Array.isArray(value) ? value : [];
  return rows
    .map((raw, index) => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const title = cleanText(item.title);
      const minAmount = rewardAmount(item);
      if (!title || !minAmount) return null;
      return {
        id: cleanText(item.id) || `reward-${index + 1}`,
        title,
        minAmount,
        description: cleanText(item.description),
        delivery: cleanText(item.delivery),
        limit: parseCampaignAmount(item.limit) || null,
        kind: normalizeRewardKind(item.kind),
        requiresShipping: item.requiresShipping === undefined ? rewardNeedsShipping(normalizeRewardKind(item.kind)) : Boolean(item.requiresShipping),
        addressRequired: item.addressRequired === undefined ? rewardNeedsShipping(normalizeRewardKind(item.kind)) : Boolean(item.addressRequired),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function dbGetCampaignForOwner(slug: string, userId: string) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه مدیریت این همراهی را نداری." };
  const meta = asJsonRecord(c.metadata);
  const [need, product, successfulPaymentCount, settlement, orderCount] = await Promise.all([
    c.needId ? prisma.need.findUnique({ where: { id: c.needId }, select: { slug: true, title: true } }) : null,
    c.productId ? prisma.product.findUnique({ where: { id: c.productId }, select: { slug: true, title: true } }) : null,
    prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } }),
    prisma.campaignSettlement.findUnique({ where: { campaignId: c.id }, select: { status: true, grossAmount: true, feeAmount: true, netAmount: true, refundedAmount: true } }),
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
      gift: cleanText(meta.gift),
      image: cleanText(meta.image),
      gallery: normalizeCampaignMedia(meta.gallery, cleanText(meta.image), cleanText(meta.videoUrl), cleanText(meta.videoPosterUrl)),
      videoUrl: cleanText(meta.videoUrl),
      campaignType: normalizeCampaignType(meta.campaignType),
      fundingModel: normalizeFundingModel(c.fundingModel || meta.fundingModel),
      targetAmount: c.targetAmount ?? 0,
      minPledge: parseCampaignAmount(meta.minPledge),
      durationDays: normalizeCampaignDuration(meta.durationDays),
      endAt: c.endAt?.toISOString() ?? "",
      whyNow: cleanText(meta.whyNow),
      risks: cleanText(meta.risks),
      refundPolicy: c.refundPolicy ?? "",
      deliveryDate: c.deliveryDate?.toISOString() ?? "",
      rewards: normalizeRewardStorage(c.rewards),
      bankAccountIban: normalizeIranIban(meta.bankAccountIban),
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

export async function dbUpdateCampaign(slug: string, userId: string, fields: Partial<CampaignSubmission>) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه مدیریت این همراهی را نداری." };
  const meta = asJsonRecord(c.metadata);
  try {
    const submittedKeys = Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);
    if (!submittedKeys.length) return { ok: false as const, status: 400, error: "تغییری برای ذخیره ارسال نشده است." };
    const successfulPaymentCount = await prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } });
    if (successfulPaymentCount > 0) {
      const nextTarget = fields.targetAmount !== undefined ? parseCampaignAmount(fields.targetAmount) : c.targetAmount ?? 0;
      const nextMinimum = fields.minPledge !== undefined ? parseCampaignAmount(fields.minPledge) : parseCampaignAmount(meta.minPledge);
      const nextFunding = fields.fundingModel !== undefined ? normalizeFundingModel(fields.fundingModel) : normalizeFundingModel(c.fundingModel || meta.fundingModel);
      const nextCampaignType = fields.campaignType !== undefined ? normalizeCampaignType(fields.campaignType) : normalizeCampaignType(meta.campaignType);
      const nextDuration = fields.durationDays !== undefined ? normalizeCampaignDuration(fields.durationDays) : normalizeCampaignDuration(meta.durationDays);
      const nextGift = fields.gift !== undefined ? cleanText(fields.gift) : cleanText(meta.gift);
      const nextIban = fields.bankAccountIban !== undefined ? normalizeIranIban(fields.bankAccountIban) : normalizeIranIban(meta.bankAccountIban);
      const nextRefund = fields.refundPolicy !== undefined ? cleanText(fields.refundPolicy) : c.refundPolicy ?? "";
      const currentDelivery = c.deliveryDate?.toISOString().slice(0, 10) ?? "";
      const nextDelivery = fields.deliveryDate !== undefined ? cleanText(fields.deliveryDate).slice(0, 10) : currentDelivery;
      const currentRewards = normalizeRewardStorage(c.rewards);
      const nextRewards = fields.rewards !== undefined ? normalizeRewardStorage(fields.rewards) : currentRewards;
      const financialTermsChanged =
        nextTarget !== (c.targetAmount ?? 0) ||
        nextMinimum !== parseCampaignAmount(meta.minPledge) ||
        nextFunding !== normalizeFundingModel(c.fundingModel || meta.fundingModel) ||
        nextCampaignType !== normalizeCampaignType(meta.campaignType) ||
        nextDuration !== normalizeCampaignDuration(meta.durationDays) ||
        nextGift !== cleanText(meta.gift) ||
        nextIban !== normalizeIranIban(meta.bankAccountIban) ||
        nextRefund !== (c.refundPolicy ?? "") ||
        nextDelivery !== currentDelivery ||
        JSON.stringify(nextRewards) !== JSON.stringify(currentRewards);
      if (financialTermsChanged) throw new Error("پس از ثبت اولین پرداخت موفق، نوع همراهی، هدف مالی، مدل تسویه، هدیه‌ها، شبا و شرایط تحویل قابل تغییر نیستند.");
    }
    const connections = { needId: c.needId, productId: c.productId };
    if (fields.needId !== undefined || fields.needSlug !== undefined) {
      const resolvedNeed = await resolveCampaignConnections({ needId: fields.needId, needSlug: fields.needSlug }, userId);
      connections.needId = resolvedNeed.needId;
    }
    if (fields.productId !== undefined || fields.productSlug !== undefined) {
      const resolvedProduct = await resolveCampaignConnections({ productId: fields.productId, productSlug: fields.productSlug }, userId);
      connections.productId = resolvedProduct.productId;
    }
    const title = fields.title !== undefined ? cleanText(fields.title) : c.title;
    const description = fields.description !== undefined ? cleanText(fields.description) : c.description ?? "";
    if (title.length < 4) throw new Error("عنوان همراهی باید حداقل ۴ نویسه باشد.");
    if (description.length < 30) throw new Error("شرح همراهی باید حداقل ۳۰ نویسه باشد.");
    const targetAmount = fields.targetAmount !== undefined ? parseCampaignAmount(fields.targetAmount) : c.targetAmount ?? 0;
    const minPledge = fields.minPledge !== undefined ? parseCampaignAmount(fields.minPledge) : parseCampaignAmount(meta.minPledge);
    if (targetAmount <= 0) throw new Error("هدف مالی معتبر وارد کن.");
    if (minPledge <= 0) throw new Error("حداقل مبلغ همراهی را وارد کن.");
    if (minPledge > targetAmount) throw new Error("حداقل همراهی نمی‌تواند از هدف مالی بیشتر باشد.");
    const newSlug = fields.slug && cleanText(fields.slug) !== c.slug ? await uniqueSlug(slugify(cleanText(fields.slug)), c.id) : c.slug;
    const rewards = fields.rewards !== undefined ? normalizeRewardStorage(fields.rewards) : undefined;
    const gallery = fields.gallery !== undefined || fields.image !== undefined || fields.videoUrl !== undefined
      ? normalizeCampaignMedia(fields.gallery ?? meta.gallery, fields.image ?? cleanText(meta.image), fields.videoUrl ?? cleanText(meta.videoUrl), fields.videoPosterUrl ?? cleanText(meta.videoPosterUrl))
      : undefined;

    const nextMeta: JsonRecord = {
      ...meta,
      category: fields.category !== undefined ? normalizeCampaignCategory(fields.category) : normalizeCampaignCategory(meta.category),
      stage: fields.stage !== undefined ? normalizeCampaignStage(fields.stage) : normalizeCampaignStage(meta.stage),
      campaignType: fields.campaignType !== undefined ? normalizeCampaignType(fields.campaignType) : normalizeCampaignType(meta.campaignType),
      fundingModel: fields.fundingModel !== undefined ? normalizeFundingModel(fields.fundingModel) : normalizeFundingModel(meta.fundingModel),
      durationDays: fields.durationDays !== undefined ? normalizeCampaignDuration(fields.durationDays) : normalizeCampaignDuration(meta.durationDays),
      minPledge,
    };
    if (fields.gift !== undefined) nextMeta.gift = cleanText(fields.gift);
    if (fields.image !== undefined) nextMeta.image = cleanText(fields.image);
    if (gallery) nextMeta.gallery = gallery;
    if (fields.videoUrl !== undefined) nextMeta.videoUrl = cleanText(fields.videoUrl);
    if (fields.videoPosterUrl !== undefined) nextMeta.videoPosterUrl = cleanText(fields.videoPosterUrl);
    if (fields.whyNow !== undefined) nextMeta.whyNow = cleanText(fields.whyNow);
    if (fields.risks !== undefined) nextMeta.risks = cleanText(fields.risks);
    if (fields.bankAccountIban !== undefined) {
      const iban = normalizeIranIban(fields.bankAccountIban);
      if (iban && !isValidIranIban(iban)) throw new Error("شماره شبای معتبر وارد کن.");
      nextMeta.bankAccountIban = iban;
    }

    const nextDurationDays = fields.durationDays !== undefined ? normalizeCampaignDuration(fields.durationDays) : normalizeCampaignDuration(meta.durationDays);
    const nextEndAt = c.publishedAt ? calculateEndAt(c.publishedAt, nextDurationDays) : calculateEndAt(c.createdAt, nextDurationDays);
    const nextDeliveryDate = fields.deliveryDate !== undefined
      ? (cleanText(fields.deliveryDate).slice(0, 10) === (c.deliveryDate?.toISOString().slice(0, 10) ?? "") ? c.deliveryDate : campaignDateOrNull(fields.deliveryDate, true))
      : c.deliveryDate;
    if (nextDeliveryDate && nextDeliveryDate < nextEndAt) throw new Error("تاریخ تحویل باید بعد از پایان همراهی باشد.");

    await prisma.campaign.update({
      where: { id: c.id },
      data: {
        slug: newSlug,
        title,
        summary: fields.subtitle !== undefined || fields.summary !== undefined ? cleanText(fields.subtitle ?? fields.summary) || null : c.summary,
        description,
        productId: connections.productId,
        needId: connections.needId,
        targetAmount,
        fundingModel: fields.fundingModel !== undefined ? normalizeFundingModel(fields.fundingModel) : c.fundingModel,
        endAt: nextEndAt,
        refundPolicy: fields.refundPolicy !== undefined ? cleanText(fields.refundPolicy) || null : c.refundPolicy,
        deliveryDate: nextDeliveryDate,
        rewards: rewards !== undefined ? (rewards.length ? (rewards as Prisma.InputJsonValue) : Prisma.JsonNull) : undefined,
        milestones: fields.milestones !== undefined ? (fields.milestones as Prisma.InputJsonValue) : undefined,
        metadata: nextMeta as Prisma.InputJsonValue,
        rewardTiers: rewards !== undefined ? {
          deleteMany: {},
          create: rewards.map((reward, index) => ({
            legacyId: reward.id,
            title: reward.title,
            description: reward.description || null,
            kind: reward.kind,
            amount: reward.minAmount,
            capacity: reward.limit,
            sortOrder: index,
            deliveryEstimate: reward.delivery || null,
            requiresShipping: reward.requiresShipping,
            addressRequired: reward.addressRequired,
          })),
        } : undefined,
      },
    });
    return { ok: true as const, slug: newSlug };
  } catch (error) {
    const message = error instanceof Error ? error.message : "ذخیره همراهی ناموفق بود.";
    return { ok: false as const, status: message.startsWith("پس از ثبت اولین پرداخت موفق") ? 409 : 400, error: message };
  }
}

export async function dbDeleteCampaign(slug: string, userId: string) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه حذف این همراهی را نداری." };
  const paymentCount = await prisma.payment.count({ where: { campaignId: c.id } });
  if (paymentCount > 0) return { ok: false as const, status: 409, error: "همراهی دارای سابقه پرداخت است و قابل حذف نیست؛ از جریان درخواست توقف استفاده کن." };
  await prisma.campaign.delete({ where: { id: c.id } });
  return { ok: true as const };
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

export async function dbGetCampaignSupporters(slug: string, limit = 14): Promise<{ recent: CampaignSupporter[]; count: number; collected: number }> {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, status: true } });
  if (!campaign || !isPublicCampaignStatus(campaign.status)) return { recent: [], count: 0, collected: 0 };
  const rows = await prisma.payment.findMany({
    where: { campaignId: campaign.id, status: PaymentStatus.success },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true } }, campaignOrder: { select: { privacyMode: true, hideAmount: true, publicDisplayName: true } } },
  });
  const aggregate = paymentAggregate(rows);
  const recent: CampaignSupporter[] = [];
  for (const payment of rows) {
    const privacy = payment.campaignOrder;
    const name = privacy?.privacyMode === "public"
      ? payment.user?.name?.trim() || "همراه رواج"
      : privacy?.privacyMode === "display_name"
        ? privacy.publicDisplayName?.trim() || "همراه رواج"
        : "همراه ناشناس";
    recent.push({ name, initial: privacy?.privacyMode === "anonymous" || !privacy ? "؟" : name.slice(0, 1), amount: privacy?.hideAmount || !privacy ? null : payment.amount, timeAgo: relativeFa(payment.createdAt) });
    if (recent.length >= limit) break;
  }
  return { recent, count: aggregate.companions, collected: aggregate.collected };
}

export type CampaignDiscussion = {
  id: string;
  user: string;
  role: string;
  question: string;
  tags: string[];
  likes: number;
  likedByMe: boolean;
  isMine: boolean;
  time: string;
  replies: { user: string; role: string; text: string; time: string }[];
};

export async function dbCampaignDiscussionMatches(slug: string, discussionId: string): Promise<boolean> {
  const discussion = await prisma.discussion.findUnique({
    where: { id: discussionId },
    select: { campaign: { select: { slug: true } } },
  });
  return discussion?.campaign?.slug === decodeSlug(slug);
}

export async function dbGetCampaignDiscussions(slug: string, userId?: string): Promise<CampaignDiscussion[]> {
  if (!(await dbCanViewCampaign(slug, userId))) return [];
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true } });
  if (!campaign) return [];
  const rows = await prisma.discussion.findMany({ where: { campaignId: campaign.id, moderationStatus: "published", deletedAt: null }, orderBy: { createdAt: "desc" }, include: { replies: { orderBy: { createdAt: "asc" } } } });
  const likeInfo = await dbDiscussionLikeInfo(rows.map((row) => row.id), userId);
  return rows.map((discussion) => {
    const info = likeInfo.get(discussion.id);
    return {
      id: discussion.id,
      user: discussion.userName ?? "کاربر رواج",
      role: discussion.userRole ?? "کاربر",
      question: discussion.question,
      tags: discussion.tag ? [discussion.tag] : ["سوال"],
      likes: info?.likes ?? 0,
      likedByMe: info?.likedByMe ?? false,
      isMine: Boolean(userId) && discussion.userId === userId,
      time: relativeFa(discussion.createdAt),
      replies: discussion.replies.map((reply) => ({ user: reply.userName ?? "کاربر رواج", role: reply.userRole ?? "کاربر", text: reply.text, time: relativeFa(reply.createdAt) })),
    };
  });
}

export async function dbAddCampaignDiscussion(slug: string, input: { question?: string; tag?: string; user?: string; role?: string; userId?: string }) {
  if (!input.userId) return { ok: false as const, error: "برای ثبت گفت‌وگو ابتدا وارد شو.", status: 401 };
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, slug: true, title: true, creatorId: true, status: true, discussionsClosed: true } });
  if (!campaign || !isPublicCampaignStatus(campaign.status)) return { ok: false as const, error: "همراهی در دسترس نیست.", status: 404 };
  if (campaign.discussionsClosed && campaign.creatorId !== input.userId) return { ok: false as const, error: "سازنده گفت‌وگوهای جدید را بسته است.", status: 409 };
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
  const userName = await resolveUserName(input.userId, input.user);
  const discussion = await prisma.discussion.create({ data: { campaignId: campaign.id, userId: input.userId, userName, userRole: cleanText(input.role) || "کاربر", question, tag: cleanText(input.tag) || "سوال" } });
  if (campaign.creatorId && campaign.creatorId !== input.userId) {
    await dbCreateNotification({ userId: campaign.creatorId, type: "discussion", actorName: userName, title: "گفت‌وگوی جدید روی همراهی‌ات", body: campaign.title, entityType: "campaign", entitySlug: campaign.slug, discussionId: discussion.id, targetHref: campaignDiscussionTargetHref(campaign.slug, discussion.id) });
  }
  return { ok: true as const, data: { id: discussion.id, user: discussion.userName ?? "کاربر رواج", role: discussion.userRole ?? "کاربر", question: discussion.question, tags: [discussion.tag ?? "سوال"], likes: 0, likedByMe: false, isMine: true, time: "همین حالا", replies: [] as CampaignDiscussion["replies"] } };
}

export type RoadmapStage = { id: string; title: string; description: string; status: "done" | "active" | "planned"; plannedAt?: string; actualAt?: string; sortOrder?: number };
export type CampaignFaqItem = { id: string; q: string; a: string };

export async function dbGetCampaignContent(slug: string, userId?: string | null): Promise<{ roadmap: RoadmapStage[]; faq: CampaignFaqItem[] }> {
  if (!(await dbCanViewCampaign(slug, userId))) return { roadmap: [], faq: [] };
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, include: { roadmapItems: { orderBy: { sortOrder: "asc" } }, faqItems: { orderBy: { sortOrder: "asc" } } } });
  const meta = asJsonRecord(c?.metadata);
  return {
    roadmap: c?.roadmapItems.length ? c.roadmapItems.map((item) => ({ id: item.id, title: item.title, description: item.description ?? "", status: item.isCurrent ? "active" : item.status === "done" ? "done" : "planned", plannedAt: item.plannedAt?.toISOString(), actualAt: item.actualAt?.toISOString(), sortOrder: item.sortOrder })) : normalizeRoadmapContent(meta.roadmap),
    faq: c?.faqItems.length ? c.faqItems.map((item) => ({ id: item.id, q: item.question, a: item.answer })) : normalizeFaqContent(meta.faq),
  };
}

export async function dbAddCampaignContent(slug: string, userId: string, kind: "roadmap" | "faq", item: Partial<RoadmapStage & CampaignFaqItem>) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "فقط سازنده همراهی می‌تواند محتوا ثبت کند." };
  let newItem: RoadmapStage | CampaignFaqItem;
  if (kind === "roadmap") {
    const title = cleanText(item.title);
    if (!title) return { ok: false as const, status: 400, error: "عنوان مرحله لازم است." };
    const status = item.status === "done" || item.status === "active" ? item.status : "planned";
    const plannedAt = campaignDateOrNull((item as RoadmapStage).plannedAt);
    const actualAt = campaignDateOrNull((item as RoadmapStage).actualAt);
    const created = await prisma.$transaction(async (tx) => {
      if (status === "active") await tx.campaignRoadmapItem.updateMany({ where: { campaignId: c.id, isCurrent: true }, data: { isCurrent: false, status: "planned" } });
      const count = await tx.campaignRoadmapItem.count({ where: { campaignId: c.id } });
      return tx.campaignRoadmapItem.create({ data: { campaignId: c.id, title, description: cleanText(item.description) || null, status, isCurrent: status === "active", plannedAt, actualAt, sortOrder: count } });
    });
    newItem = { id: created.id, title: created.title, description: created.description ?? "", status: created.isCurrent ? "active" : created.status === "done" ? "done" : "planned", plannedAt: created.plannedAt?.toISOString(), actualAt: created.actualAt?.toISOString(), sortOrder: created.sortOrder };
  } else {
    const q = cleanText(item.q);
    const a = cleanText(item.a);
    if (!q || !a) return { ok: false as const, status: 400, error: "پرسش و پاسخ لازم است." };
    const count = await prisma.campaignFaq.count({ where: { campaignId: c.id } });
    const created = await prisma.campaignFaq.create({ data: { campaignId: c.id, question: q, answer: a, sortOrder: count } });
    newItem = { id: created.id, q: created.question, a: created.answer };
  }
  return { ok: true as const, item: newItem };
}

export async function dbRemoveCampaignContent(slug: string, userId: string, kind: "roadmap" | "faq", id: string) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه حذف نداری." };
  if (kind === "roadmap") await prisma.campaignRoadmapItem.deleteMany({ where: { id, campaignId: c.id } });
  else await prisma.campaignFaq.deleteMany({ where: { id, campaignId: c.id } });
  return { ok: true as const };
}

export async function dbUpdateCampaignContent(slug: string, userId: string, kind: "roadmap" | "faq", id: string, item: Partial<RoadmapStage & CampaignFaqItem>) {
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true } });
  if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (campaign.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه ویرایش نداری." };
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
    return { ok: true as const, item: updated };
  }
  const q = cleanText(item.q);
  const a = cleanText(item.a);
  if (!q || !a) return { ok: false as const, status: 400, error: "پرسش و پاسخ لازم است." };
  const existing = await prisma.campaignFaq.findFirst({ where: { id, campaignId: campaign.id }, select: { id: true } });
  if (!existing) return { ok: false as const, status: 404, error: "پرسش پیدا نشد." };
  const updated = await prisma.campaignFaq.update({ where: { id }, data: { question: q, answer: a } });
  return { ok: true as const, item: updated };
}

export type CampaignUpdateView = { id: string; title: string; body: string; timeAgo: string; createdAt: string; sortOrder: number };

export async function dbListCampaignUpdates(slug: string, userId?: string | null): Promise<CampaignUpdateView[]> {
  if (!(await dbCanViewCampaign(slug, userId))) return [];
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true } });
  if (!c) return [];
  const rows = await prisma.campaignUpdate.findMany({ where: { campaignId: c.id }, orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }], take: 30 });
  return rows.map((update) => ({ id: update.id, title: update.title, body: update.body, timeAgo: relativeFa(update.publishedAt), createdAt: update.publishedAt.toISOString(), sortOrder: update.sortOrder }));
}

export async function dbAddCampaignUpdate(slug: string, userId: string, input: { title?: string; body?: string }) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "فقط سازنده همراهی می‌تواند آپدیت ثبت کند." };
  const title = cleanText(input.title);
  const body = cleanText(input.body);
  if (!title || !body) return { ok: false as const, status: 400, error: "عنوان و متن آپدیت لازم است." };
  const count = await prisma.campaignUpdate.count({ where: { campaignId: c.id } });
  const update = await prisma.campaignUpdate.create({ data: { campaignId: c.id, title, body, sortOrder: count } });
  return { ok: true as const, update: { id: update.id, title: update.title, body: update.body, timeAgo: "همین حالا", createdAt: update.publishedAt.toISOString(), sortOrder: update.sortOrder } };
}

export async function dbUpdateCampaignUpdate(slug: string, userId: string, id: string, input: { title?: string; body?: string; sortOrder?: number }) {
  const update = await prisma.campaignUpdate.findFirst({ where: { id, campaign: { slug: decodeSlug(slug), creatorId: userId } } });
  if (!update) return { ok: false as const, status: 404, error: "آپدیت پیدا نشد یا دسترسی نداری." };
  const title = cleanText(input.title ?? update.title);
  const body = cleanText(input.body ?? update.body);
  if (!title || !body) return { ok: false as const, status: 400, error: "عنوان و متن آپدیت لازم است." };
  const saved = await prisma.campaignUpdate.update({ where: { id }, data: { title, body, sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : update.sortOrder } });
  return { ok: true as const, update: saved };
}

export async function dbDeleteCampaignUpdate(slug: string, userId: string, id: string) {
  const update = await prisma.campaignUpdate.findFirst({ where: { id, campaign: { slug: decodeSlug(slug), creatorId: userId } }, select: { id: true } });
  if (!update) return { ok: false as const, status: 404, error: "آپدیت پیدا نشد یا دسترسی نداری." };
  await prisma.campaignUpdate.delete({ where: { id } });
  return { ok: true as const };
}

export async function dbIsCampaignOwner(slug: string, userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { creatorId: true } });
  return campaign?.creatorId === userId;
}
