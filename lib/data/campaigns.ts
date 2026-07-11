import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import type { HamrahiMedia, HamrahiSummary, HamrahiSupportPackage } from "@/lib/ravaj-hamrahi";
import { prisma } from "@/lib/db/prisma";
import { dbDiscussionLikeInfo, resolveUserName } from "@/lib/data/products";
import { dbCreateNotification } from "@/lib/data/notifications";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import {
  campaignFundingLabel,
  campaignGiftStatusLabel,
  campaignStageLabel,
  campaignTypeLabel,
  isValidIranIban,
  normalizeCampaignCategory,
  normalizeCampaignDuration,
  normalizeCampaignStage,
  normalizeCampaignType,
  normalizeFundingModel,
  normalizeGiftStatus,
  normalizeIranIban,
  parseCampaignAmount,
} from "@/lib/campaign-taxonomy";

export const PUBLIC_CAMPAIGN_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

type JsonRecord = Record<string, unknown>;
type CampaignRow = Prisma.CampaignGetPayload<{ include: { creator: { select: { name: true; avatar: true } } } }>;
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
  const endsAt = new Date(start.getTime() + durationDays * 86_400_000);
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
  const supportPackages = normalizeCampaignPackages(c.rewards ?? meta.rewards, rewardReservationCounts(payments));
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
    verified: Boolean(c.creatorId),
    gallery,
    videoUrl: cleanText(meta.videoUrl) || undefined,
    videoPosterUrl: cleanText(meta.videoPosterUrl) || undefined,
    supportPackages,
    campaignType: campaignTypeLabel(campaignType),
    fundingModel: campaignFundingLabel(meta.fundingModel),
    minPledge: minPledge || undefined,
    paymentEnabled: c.paymentEnabled,
    refundPolicy: c.refundPolicy || undefined,
    whyNow: cleanText(meta.whyNow) || undefined,
    risks: cleanText(meta.risks) || undefined,
    giftStatus: campaignGiftStatusLabel(meta.giftStatus),
    deliveryDate: c.deliveryDate?.toISOString(),
    endsAt: dates.endsAt.toISOString(),
    durationDays: dates.durationDays,
    ...linked,
  };
}

const campaignOwnerInclude = { creator: { select: { name: true, avatar: true } } } satisfies Prisma.CampaignInclude;

export async function dbListHamrahi(): Promise<HamrahiSummary[]> {
  const rows = await prisma.campaign.findMany({
    where: { status: { in: PUBLIC_CAMPAIGN_STATUSES } },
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

export async function dbGetHamrahiBySlug(rawSlug: string): Promise<HamrahiSummary | null> {
  const slug = decodeSlug(rawSlug);
  const campaign = await prisma.campaign.findUnique({ where: { slug }, include: campaignOwnerInclude });
  if (!campaign || !isPublicCampaignStatus(campaign.status)) return null;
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
  giftStatus?: string;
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

  return prisma.campaign.create({
    data: {
      slug,
      title: valid.title,
      summary: cleanText(input.subtitle ?? input.summary) || null,
      description: valid.description,
      type: "hamrahi",
      status: ReviewStatus.pending_review,
      creatorId: creatorId ?? null,
      productId: connections.productId,
      needId: connections.needId,
      targetAmount: valid.targetAmount,
      feePercent: 0,
      paymentEnabled: false,
      refundPolicy: cleanText(input.refundPolicy) || null,
      deliveryDate: campaignDateOrNull(input.deliveryDate, true),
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
        giftStatus: normalizeGiftStatus(input.giftStatus),
      } as Prisma.InputJsonValue,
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
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function dbGetCampaignForOwner(slug: string, userId: string) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه مدیریت این همراهی را نداری." };
  const meta = asJsonRecord(c.metadata);
  const [need, product, successfulPaymentCount] = await Promise.all([
    c.needId ? prisma.need.findUnique({ where: { id: c.needId }, select: { slug: true, title: true } }) : null,
    c.productId ? prisma.product.findUnique({ where: { id: c.productId }, select: { slug: true, title: true } }) : null,
    prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } }),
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
      fundingModel: normalizeFundingModel(meta.fundingModel),
      targetAmount: c.targetAmount ?? 0,
      minPledge: parseCampaignAmount(meta.minPledge),
      durationDays: normalizeCampaignDuration(meta.durationDays),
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
      giftStatus: normalizeGiftStatus(meta.giftStatus),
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
    if (submittedKeys.every((key) => key === "giftStatus")) {
      await prisma.campaign.update({
        where: { id: c.id },
        data: {
          metadata: {
            ...meta,
            giftStatus: normalizeGiftStatus(fields.giftStatus),
          } as Prisma.InputJsonValue,
        },
      });
      return { ok: true as const, slug: c.slug };
    }

    const successfulPaymentCount = await prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } });
    if (successfulPaymentCount > 0) {
      const nextTarget = fields.targetAmount !== undefined ? parseCampaignAmount(fields.targetAmount) : c.targetAmount ?? 0;
      const nextMinimum = fields.minPledge !== undefined ? parseCampaignAmount(fields.minPledge) : parseCampaignAmount(meta.minPledge);
      const nextFunding = fields.fundingModel !== undefined ? normalizeFundingModel(fields.fundingModel) : normalizeFundingModel(meta.fundingModel);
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
        nextFunding !== normalizeFundingModel(meta.fundingModel) ||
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
      giftStatus: fields.giftStatus !== undefined ? normalizeGiftStatus(fields.giftStatus) : normalizeGiftStatus(meta.giftStatus),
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
        refundPolicy: fields.refundPolicy !== undefined ? cleanText(fields.refundPolicy) || null : c.refundPolicy,
        deliveryDate: fields.deliveryDate !== undefined
          ? (cleanText(fields.deliveryDate).slice(0, 10) === (c.deliveryDate?.toISOString().slice(0, 10) ?? "")
              ? c.deliveryDate
              : campaignDateOrNull(fields.deliveryDate, true))
          : c.deliveryDate,
        rewards: rewards !== undefined ? (rewards.length ? (rewards as Prisma.InputJsonValue) : Prisma.JsonNull) : undefined,
        milestones: fields.milestones !== undefined ? (fields.milestones as Prisma.InputJsonValue) : undefined,
        metadata: nextMeta as Prisma.InputJsonValue,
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
  const successfulPayments = await prisma.payment.count({ where: { campaignId: c.id, status: PaymentStatus.success } });
  if (successfulPayments > 0) return { ok: false as const, status: 409, error: "همراهی دارای پرداخت موفق است و قابل حذف نیست؛ برای توقف انتشار با پشتیبانی تماس بگیر." };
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
    include: { user: { select: { name: true } } },
  });
  const aggregate = paymentAggregate(rows);
  const seen = new Set<string>();
  const recent: CampaignSupporter[] = [];
  for (const payment of rows) {
    const key = payment.userId || `guest:${payment.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = payment.user?.name?.trim() || "همراه رواج";
    recent.push({ name, initial: name.slice(0, 1), amount: payment.amount, timeAgo: relativeFa(payment.createdAt) });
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
  const rows = await prisma.discussion.findMany({ where: { campaignId: campaign.id }, orderBy: { createdAt: "desc" }, include: { replies: { orderBy: { createdAt: "asc" } } } });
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
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, slug: true, title: true, creatorId: true, status: true } });
  if (!campaign || !isPublicCampaignStatus(campaign.status)) return { ok: false as const, error: "همراهی در دسترس نیست.", status: 404 };
  const question = cleanText(input.question);
  if (question.length < 3) return { ok: false as const, error: "متن گفت‌وگو را کامل‌تر بنویس.", status: 400 };
  const userName = await resolveUserName(input.userId, input.user);
  const discussion = await prisma.discussion.create({ data: { campaignId: campaign.id, userId: input.userId, userName, userRole: cleanText(input.role) || "کاربر", question, tag: cleanText(input.tag) || "سوال" } });
  if (campaign.creatorId && campaign.creatorId !== input.userId) {
    await dbCreateNotification({ userId: campaign.creatorId, type: "discussion", actorName: userName, title: "گفت‌وگوی جدید روی همراهی‌ات", body: campaign.title, entityType: "campaign", entitySlug: campaign.slug, discussionId: discussion.id, targetHref: campaignDiscussionTargetHref(campaign.slug, discussion.id) });
  }
  return { ok: true as const, data: { id: discussion.id, user: discussion.userName ?? "کاربر رواج", role: discussion.userRole ?? "کاربر", question: discussion.question, tags: [discussion.tag ?? "سوال"], likes: 0, likedByMe: false, isMine: true, time: "همین حالا", replies: [] as CampaignDiscussion["replies"] } };
}

export type RoadmapStage = { id: string; title: string; description: string; status: "done" | "active" | "planned" };
export type CampaignFaqItem = { id: string; q: string; a: string };

export async function dbGetCampaignContent(slug: string, userId?: string | null): Promise<{ roadmap: RoadmapStage[]; faq: CampaignFaqItem[] }> {
  if (!(await dbCanViewCampaign(slug, userId))) return { roadmap: [], faq: [] };
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { metadata: true } });
  const meta = asJsonRecord(c?.metadata);
  return { roadmap: normalizeRoadmapContent(meta.roadmap), faq: normalizeFaqContent(meta.faq) };
}

export async function dbAddCampaignContent(slug: string, userId: string, kind: "roadmap" | "faq", item: Partial<RoadmapStage & CampaignFaqItem>) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "فقط سازنده همراهی می‌تواند محتوا ثبت کند." };
  const meta = asJsonRecord(c.metadata);
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  let newItem: RoadmapStage | CampaignFaqItem;
  if (kind === "roadmap") {
    const title = cleanText(item.title);
    if (!title) return { ok: false as const, status: 400, error: "عنوان مرحله لازم است." };
    const status = item.status === "done" || item.status === "active" ? item.status : "planned";
    newItem = { id, title, description: cleanText(item.description), status };
  } else {
    const q = cleanText(item.q);
    const a = cleanText(item.a);
    if (!q || !a) return { ok: false as const, status: 400, error: "پرسش و پاسخ لازم است." };
    newItem = { id, q, a };
  }
  const list = Array.isArray(meta[kind]) ? (meta[kind] as unknown[]) : [];
  await prisma.campaign.update({ where: { id: c.id }, data: { metadata: { ...meta, [kind]: [...list, newItem] } as Prisma.InputJsonValue } });
  return { ok: true as const, item: newItem };
}

export async function dbRemoveCampaignContent(slug: string, userId: string, kind: "roadmap" | "faq", id: string) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازه حذف نداری." };
  const meta = asJsonRecord(c.metadata);
  const list = Array.isArray(meta[kind]) ? (meta[kind] as Array<{ id: string }>) : [];
  await prisma.campaign.update({ where: { id: c.id }, data: { metadata: { ...meta, [kind]: list.filter((item) => item.id !== id) } as Prisma.InputJsonValue } });
  return { ok: true as const };
}

export type CampaignUpdateView = { id: string; title: string; body: string; timeAgo: string; createdAt: string };

export async function dbListCampaignUpdates(slug: string, userId?: string | null): Promise<CampaignUpdateView[]> {
  if (!(await dbCanViewCampaign(slug, userId))) return [];
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true } });
  if (!c) return [];
  const rows = await prisma.campaignUpdate.findMany({ where: { campaignId: c.id }, orderBy: { createdAt: "desc" }, take: 30 });
  return rows.map((update) => ({ id: update.id, title: update.title, body: update.body, timeAgo: relativeFa(update.createdAt), createdAt: update.createdAt.toISOString() }));
}

export async function dbAddCampaignUpdate(slug: string, userId: string, input: { title?: string; body?: string }) {
  const c = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "فقط سازنده همراهی می‌تواند آپدیت ثبت کند." };
  const title = cleanText(input.title);
  const body = cleanText(input.body);
  if (!title || !body) return { ok: false as const, status: 400, error: "عنوان و متن آپدیت لازم است." };
  const update = await prisma.campaignUpdate.create({ data: { campaignId: c.id, title, body } });
  return { ok: true as const, update: { id: update.id, title: update.title, body: update.body, timeAgo: "همین حالا", createdAt: update.createdAt.toISOString() } };
}

export async function dbIsCampaignOwner(slug: string, userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { creatorId: true } });
  return campaign?.creatorId === userId;
}
