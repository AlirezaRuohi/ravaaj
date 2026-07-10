import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import type { HamrahiMedia, HamrahiSummary, HamrahiSupportPackage } from "@/lib/ravaj-hamrahi";
import { prisma } from "@/lib/db/prisma";
import { dbDiscussionLikeInfo, resolveUserName } from "@/lib/data/products";
import { dbCreateNotification } from "@/lib/data/notifications";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

function campaignDiscussionTargetHref(slug: string, discussionId?: string | null) {
  const base = `/hamrahi/${encodeURIComponent(slug)}`;
  return discussionId ? `${base}?discussion=${encodeURIComponent(discussionId)}#discussions` : base;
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

// ─── ویرایش/حذف کمپینِ خود کاربر (از داشبورد) ───────────────────────
export async function dbUpdateCampaign(
  slug: string,
  userId: string,
  fields: Partial<CampaignSubmission> & { giftStatus?: string },
) {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "Campaign not found" };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "Not your campaign" };

  const meta = (c.metadata ?? {}) as Record<string, unknown>;
  const data: { title?: string; summary?: string | null; description?: string } = {};
  if (typeof fields.title === "string" && fields.title.trim()) { data.title = fields.title.trim(); meta.title = data.title; }
  if (typeof fields.subtitle === "string") { data.summary = fields.subtitle.trim() || null; meta.subtitle = fields.subtitle.trim(); }
  if (typeof fields.description === "string" && fields.description.trim()) { data.description = fields.description.trim(); meta.description = data.description; }
  if (typeof fields.category === "string") { meta.category = fields.category.trim(); }
  if (typeof fields.stage === "string") { meta.stage = fields.stage.trim(); }
  if (typeof fields.gift === "string") { meta.gift = fields.gift.trim(); }
  if (typeof fields.image === "string") { meta.image = fields.image.trim(); }
  if (typeof fields.campaignType === "string") { meta.campaignType = fields.campaignType.trim(); }
  if (typeof fields.whyNow === "string") { meta.whyNow = fields.whyNow.trim(); }
  if (typeof fields.refundPolicy === "string") { meta.refundPolicy = fields.refundPolicy.trim(); }
  if (typeof fields.durationDays === "number" && Number.isFinite(fields.durationDays)) { meta.durationDays = Math.max(1, Math.round(fields.durationDays)); }
  // وضعیتِ تحویلِ هدیه (سازنده تعیین می‌کند): در انتظار / در حال آماده‌سازی / تحویل‌شده.
  if (typeof fields.giftStatus === "string" && ["pending", "delivering", "delivered"].includes(fields.giftStatus)) {
    meta.giftStatus = fields.giftStatus;
  }

  await prisma.campaign.update({ where: { slug }, data: { ...data, metadata: meta as object } });
  return { ok: true as const };
}

export async function dbDeleteCampaign(slug: string, userId: string) {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { creatorId: true } });
  if (!c) return { ok: false as const, status: 404, error: "Campaign not found" };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "Not your campaign" };
  await prisma.campaign.delete({ where: { slug } });
  return { ok: true as const };
}

export async function dbGetCampaignDiscussions(slug: string, userId?: string): Promise<CampaignDiscussion[]> {
  const campaign = await prisma.campaign.findUnique({ where: { slug }, select: { id: true } });
  if (!campaign) return [];
  const rows = await prisma.discussion.findMany({
    where: { campaignId: campaign.id },
    orderBy: { createdAt: "desc" },
    include: { replies: { orderBy: { createdAt: "asc" } } },
  });
  const likeInfo = await dbDiscussionLikeInfo(rows.map((d) => d.id), userId);
  return rows.map((d) => {
    const li = likeInfo.get(d.id);
    return {
      id: d.id,
      user: d.userName ?? "کاربر رواج",
      role: d.userRole ?? "کاربر",
      question: d.question,
      tags: d.tag ? [d.tag] : ["سوال"],
      likes: li?.likes ?? 0,
      likedByMe: li?.likedByMe ?? false,
      isMine: Boolean(userId) && d.userId === userId,
      time: "همین الان",
      replies: d.replies.map((r) => ({ user: r.userName ?? "کاربر رواج", role: r.userRole ?? "کاربر", text: r.text, time: "همین الان" })),
    };
  });
}

export async function dbAddCampaignDiscussion(
  slug: string,
  input: { question?: string; tag?: string; user?: string; role?: string; userId?: string },
) {
  const campaign = await prisma.campaign.findUnique({ where: { slug }, select: { id: true, slug: true, title: true, creatorId: true } });
  if (!campaign) return { ok: false as const, error: "Campaign not found", status: 404 };
  const question = input.question?.trim();
  if (!question) return { ok: false as const, error: "Question is required", status: 400 };
  const userName = await resolveUserName(input.userId, input.user);
  const d = await prisma.discussion.create({
    data: { campaignId: campaign.id, userId: input.userId ?? null, userName, userRole: input.role?.trim() || "کاربر", question, tag: input.tag?.trim() || "سوال" },
  });
  if (campaign.creatorId && campaign.creatorId !== input.userId) {
    await dbCreateNotification({
      userId: campaign.creatorId,
      type: "discussion",
      actorName: userName,
      title: "گفت‌وگوی جدید روی همراهی‌ات",
      body: campaign.title,
      entityType: "campaign",
      entitySlug: campaign.slug,
      discussionId: d.id,
      targetHref: campaignDiscussionTargetHref(campaign.slug, d.id),
    });
  }
  return {
    ok: true as const,
    data: { id: d.id, user: d.userName ?? "کاربر رواج", role: d.userRole ?? "کاربر", question: d.question, tags: [d.tag ?? "سوال"], likes: 0, likedByMe: false, isMine: true, time: "همین الان", replies: [] as CampaignDiscussion["replies"] },
  };
}

type CampaignRow = Prisma.CampaignGetPayload<{
  include: { creator: { select: { name: true; avatar: true } } };
}>;


type JsonRecord = Record<string, unknown>;

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function normalizeCampaignMedia(value: unknown, coverImage?: string | null, videoUrl?: string | null, videoPosterUrl?: string | null): HamrahiMedia[] {
  const rows = Array.isArray(value) ? value : [];
  const items: HamrahiMedia[] = rows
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
      } satisfies HamrahiMedia;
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

function formatPackagePrice(value: unknown): string {
  const amount = typeof value === "number" ? value : Number(cleanText(value).replace(/[^0-9]/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return "۰ تومان";
  return `${amount.toLocaleString("fa-IR")} تومان`;
}

function normalizeCampaignPackages(value: unknown): HamrahiSupportPackage[] {
  const rows = Array.isArray(value) ? value : [];
  return rows
    .map((raw, index): HamrahiSupportPackage | null => {
      if (!raw || typeof raw !== "object") return null;
      const item = raw as JsonRecord;
      const title = cleanText(item.title);
      const minAmount = cleanText(item.minAmount ?? item.amount ?? item.price);
      if (!title || !minAmount) return null;
      return {
        id: cleanText(item.id) || `reward-${index + 1}`,
        title,
        price: formatPackagePrice(minAmount),
        description: cleanText(item.description) || undefined,
        delivery: cleanText(item.delivery) || "پس از رسیدن پروژه به هدف و شروع تحویل",
        perks: [cleanText(item.description), "دریافت آپدیت‌های مسیر ساخت", "ثبت نام در فهرست همراهان"].filter(Boolean).slice(0, 3),
        category: index === 0 ? "starter" : index === 1 ? "popular" : "vip",
      } satisfies HamrahiSupportPackage;
    })
    .filter((item): item is HamrahiSupportPackage => item !== null);
}

function buildHamrahi(c: CampaignRow): HamrahiSummary {
  const meta = (c.metadata ?? {}) as Partial<HamrahiSummary> & JsonRecord & { _kind?: string; tone?: HamrahiSummary["tone"] };
  const coverImage = cleanText(meta.image ?? meta.coverImage ?? meta.cover) || "/images/hamrahi/cards/instagram-order-manager.webp";
  const gallery = normalizeCampaignMedia(meta.gallery, coverImage, meta.videoUrl as string | undefined, meta.videoPosterUrl as string | undefined);
  const packages = normalizeCampaignPackages(c.rewards ?? meta.rewards);
  const ownerName = cleanText(c.creator?.name) || cleanText(meta.maker) || "تیم سازنده";
  const ownerAvatar = cleanText(c.creator?.avatar) || cleanText(meta.ownerAvatar);
  const fallbackAvatar = cleanText(meta.avatar) || ownerName.slice(0, 1);

  if (meta._kind === "hamrahi" && meta.tone && meta.maker) {
    // داده‌ی نمایشی (تصویر، سازنده، مرحله، هدیه و …) از metadata می‌آید، اما «پیشرفت»
    // باید از ستون‌های زنده‌ی دیتابیس خوانده شود تا پرداخت‌های واقعیِ روی کمپینِ
    // کاربرساخته منعکس شوند (metadata موقعِ ساخت با مقدارِ صفر منجمد شده است).
    return {
      ...(meta as HamrahiSummary),
      slug: c.slug,
      image: coverImage,
      maker: ownerName,
      avatar: fallbackAvatar,
      ownerAvatar: ownerAvatar || undefined,
      collected: c.currentAmount,
      companions: c.supporterCount,
      goal: c.targetAmount ?? meta.goal ?? c.currentAmount,
      gallery,
      videoUrl: cleanText(meta.videoUrl) || undefined,
      videoPosterUrl: cleanText(meta.videoPosterUrl) || undefined,
      supportPackages: packages,
    };
  }
  return {
    id: 0,
    slug: c.slug,
    title: c.title,
    subtitle: c.summary ?? "",
    description: c.description ?? c.summary ?? c.title,
    category: c.type ?? "همراهی",
    stage: cleanText(meta.stage) || "در حال اجرا",
    gift: cleanText(meta.gift) || packages[0]?.title || "هدیه همراهی",
    badges: ["دعوت فعال"],
    image: coverImage,
    tone: "shop",
    maker: ownerName,
    makerRole: cleanText(meta.makerRole) || "سازنده دعوت به همراهی",
    avatar: fallbackAvatar || (ownerName || c.title).slice(0, 1),
    ownerAvatar: ownerAvatar || undefined,
    collected: c.currentAmount,
    goal: c.targetAmount ?? c.currentAmount,
    companions: c.supporterCount,
    daysLeft: Number(meta.daysLeft) || 10,
    createdAt: c.createdAt.toISOString(),
    gallery,
    videoUrl: cleanText(meta.videoUrl) || undefined,
    videoPosterUrl: cleanText(meta.videoPosterUrl) || undefined,
    supportPackages: packages,
  };
}

const campaignOwnerInclude = {
  creator: { select: { name: true, avatar: true } },
} satisfies Prisma.CampaignInclude;

export async function dbListHamrahi(): Promise<HamrahiSummary[]> {
  // «تأیید» ادمین وضعیت را approved و «انتشار» آن را published می‌کند؛ هر دو در فهرست عمومی دیده شوند.
  const rows = await prisma.campaign.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    orderBy: { createdAt: "desc" },
    include: campaignOwnerInclude,
  });
  return rows.map(buildHamrahi);
}

export async function dbGetHamrahiBySlug(rawSlug: string): Promise<HamrahiSummary | null> {
  const slug = decodeSlug(rawSlug);
  const c = await prisma.campaign.findUnique({ where: { slug }, include: campaignOwnerInclude });
  if (!c || !PUBLIC_REVIEW_STATUSES.includes(c.status)) return null;
  return buildHamrahi(c);
}

// ── محتوای ویرایش‌پذیرِ سازنده: مسیر ساخت + پرسش‌های متداول (در metadata کمپین) ──
export type RoadmapStage = { id: string; title: string; description: string; status: "done" | "active" | "planned" };
export type CampaignFaqItem = { id: string; q: string; a: string };

export async function dbGetCampaignContent(slug: string): Promise<{ roadmap: RoadmapStage[]; faq: CampaignFaqItem[] }> {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { metadata: true } });
  const m = (c?.metadata ?? {}) as Record<string, unknown>;
  return {
    roadmap: Array.isArray(m.roadmap) ? (m.roadmap as RoadmapStage[]) : [],
    faq: Array.isArray(m.faq) ? (m.faq as CampaignFaqItem[]) : [],
  };
}

export async function dbAddCampaignContent(
  slug: string,
  userId: string,
  kind: "roadmap" | "faq",
  item: Partial<RoadmapStage & CampaignFaqItem>,
) {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { id: true, creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "فقط سازندهٔ این همراهی می‌تواند محتوا ثبت کند." };
  const m = (c.metadata ?? {}) as Record<string, unknown>;
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  let newItem: RoadmapStage | CampaignFaqItem;
  if (kind === "roadmap") {
    const title = item.title?.trim();
    const description = item.description?.trim() ?? "";
    if (!title) return { ok: false as const, status: 400, error: "عنوان مرحله لازم است." };
    const status = item.status === "done" || item.status === "active" || item.status === "planned" ? item.status : "planned";
    newItem = { id, title, description, status };
  } else {
    const q = item.q?.trim();
    const a = item.a?.trim() ?? "";
    if (!q || !a) return { ok: false as const, status: 400, error: "پرسش و پاسخ لازم است." };
    newItem = { id, q, a };
  }
  const list = Array.isArray(m[kind]) ? (m[kind] as unknown[]) : [];
  await prisma.campaign.update({ where: { id: c.id }, data: { metadata: { ...m, [kind]: [...list, newItem] } as Prisma.InputJsonValue } });
  return { ok: true as const, item: newItem };
}

export async function dbRemoveCampaignContent(slug: string, userId: string, kind: "roadmap" | "faq", id: string) {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { id: true, creatorId: true, metadata: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "اجازهٔ حذف نداری." };
  const m = (c.metadata ?? {}) as Record<string, unknown>;
  const list = Array.isArray(m[kind]) ? (m[kind] as Array<{ id: string }>) : [];
  await prisma.campaign.update({ where: { id: c.id }, data: { metadata: { ...m, [kind]: list.filter((x) => x.id !== id) } as Prisma.InputJsonValue } });
  return { ok: true as const };
}

export type CampaignUpdateView = { id: string; title: string; body: string; timeAgo: string; createdAt: string };

export async function dbListCampaignUpdates(slug: string): Promise<CampaignUpdateView[]> {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { id: true } });
  if (!c) return [];
  const rows = await prisma.campaignUpdate.findMany({ where: { campaignId: c.id }, orderBy: { createdAt: "desc" }, take: 30 });
  return rows.map((u) => ({ id: u.id, title: u.title, body: u.body, timeAgo: relativeFa(u.createdAt), createdAt: u.createdAt.toISOString() }));
}

export async function dbAddCampaignUpdate(slug: string, userId: string, input: { title?: string; body?: string }) {
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { id: true, creatorId: true } });
  if (!c) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  if (c.creatorId !== userId) return { ok: false as const, status: 403, error: "فقط سازندهٔ این همراهی می‌تواند آپدیت ثبت کند." };
  const title = input.title?.trim();
  const body = input.body?.trim();
  if (!title || !body) return { ok: false as const, status: 400, error: "عنوان و متن آپدیت لازم است." };
  const u = await prisma.campaignUpdate.create({ data: { campaignId: c.id, title, body } });
  return { ok: true as const, update: { id: u.id, title: u.title, body: u.body, timeAgo: "همین حالا", createdAt: u.createdAt.toISOString() } };
}

export async function dbIsCampaignOwner(slug: string, userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const c = await prisma.campaign.findUnique({ where: { slug }, select: { creatorId: true } });
  return Boolean(c && c.creatorId === userId);
}

export type CampaignSupporter = { name: string; initial: string; amount: number | null; timeAgo: string };

function relativeFa(date: Date): string {
  const diff = Date.now() - date.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "همین حالا";
  if (m < 60) return `${m.toLocaleString("fa-IR")} دقیقه پیش`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h.toLocaleString("fa-IR")} ساعت پیش`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d.toLocaleString("fa-IR")} روز پیش`;
  return date.toLocaleDateString("fa-IR", { month: "long", day: "numeric" });
}

// همراهانِ واقعی این کمپین = فقط کسانی که پرداخت موفق داشته‌اند (جدیدترین‌ها اول).
// (کلیکِ دکمهٔ «همراهی» در اینجا حساب نمی‌شود؛ جامعهٔ همراهان فقط پرداخت‌کننده‌هاست.)
export async function dbGetCampaignSupporters(slug: string, limit = 14): Promise<{ recent: CampaignSupporter[]; count: number; collected: number }> {
  const campaign = await prisma.campaign.findUnique({ where: { slug }, select: { id: true, currentAmount: true } });
  if (!campaign) return { recent: [], count: 0, collected: 0 };
  const [payRows, distinct] = await Promise.all([
    prisma.payment.findMany({
      where: { campaignId: campaign.id, status: PaymentStatus.success },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { user: { select: { name: true } } },
    }),
    prisma.payment.findMany({ where: { campaignId: campaign.id, status: PaymentStatus.success }, select: { userId: true } }),
  ]);

  const recent: CampaignSupporter[] = payRows.map((p) => {
    const name = p.user?.name?.trim() || "همراه رواج";
    return { name, initial: name.slice(0, 1), amount: p.amount, timeAgo: relativeFa(p.createdAt) };
  });

  // تعداد همراهان = کاربرانِ یکتا با پرداخت موفق (+ پرداخت‌های مهمان)
  const uniqueUsers = new Set<string>();
  let guest = 0;
  for (const d of distinct) {
    if (d.userId) uniqueUsers.add(d.userId);
    else guest += 1;
  }
  const count = uniqueUsers.size + guest;

  return { recent: recent.slice(0, limit), count, collected: campaign.currentAmount };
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
  whyNow?: string;
  type?: string;
  targetAmount?: number;
  feePercent?: number;
  refundPolicy?: string;
  deliveryDate?: string;
  rewards?: unknown;
  milestones?: unknown;
  productId?: string;
  needId?: string;
  needSlug?: string;
};

function slugify(value: string): string {
  return makeSlug(value, "campaign");
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 1;
  while (await prisma.campaign.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

export async function dbCreateCampaign(
  input: CampaignSubmission,
  creator?: string | { id: string; name?: string | null },
) {
  const creatorId = typeof creator === "string" ? creator : creator?.id;
  const creatorName = (typeof creator === "object" ? creator?.name : null) || "سازنده رواج";
  const needSlug = cleanText(input.needSlug);
  let resolvedNeedId = input.needId || null;
  if (needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: needSlug }, select: { id: true, status: true, metadata: true } });
    const needMeta = (need?.metadata ?? {}) as Record<string, unknown>;
    if (!need || !PUBLIC_REVIEW_STATUSES.includes(need.status) || needMeta.allowPublic === false) {
      throw new Error("نیاز مبدا معتبر یا منتشرشده نیست.");
    }
    resolvedNeedId = need.id;
  }
  const slug = await uniqueSlug(slugify(input.slug?.trim() ? input.slug : input.title));
  const goal = input.targetAmount ?? 0;
  const gallery = normalizeCampaignMedia(input.gallery, input.image, input.videoUrl, input.videoPosterUrl);
  const supportPackages = normalizeCampaignPackages(input.rewards);

  // یک HamrahiSummary کامل می‌سازیم تا صفحه جزئیات همراهی، کمپینِ ثبت‌شده را کامل رندر کند
  const hamrahi: HamrahiSummary & { _kind: string } = {
    _kind: "hamrahi",
    id: Date.now(),
    slug,
    title: input.title,
    subtitle: input.subtitle || input.summary || "",
    description: input.description || input.summary || input.title,
    category: input.category || "همراهی",
    stage: input.stage || "نمونه اولیه",
    gift: input.gift || "هدیه همراهی",
    badges: ["دعوت فعال"],
    image: input.image || "/images/hamrahi/cards/instagram-order-manager.webp",
    gallery,
    videoUrl: cleanText(input.videoUrl) || undefined,
    videoPosterUrl: cleanText(input.videoPosterUrl) || undefined,
    supportPackages,
    tone: "shop",
    maker: creatorName,
    makerRole: "سازنده دعوت به همراهی",
    avatar: creatorName.slice(0, 1),
    collected: 0,
    goal,
    companions: 0,
    daysLeft: input.durationDays ?? 30,
    createdAt: new Date().toISOString().slice(0, 10),
    verified: false,
  };

  return prisma.campaign.create({
    data: {
      slug,
      title: input.title,
      summary: input.subtitle || input.summary || null,
      description: input.description || input.summary || input.title,
      type: "hamrahi",
      status: ReviewStatus.pending_review,
      creatorId: creatorId ?? null,
      productId: input.productId || null,
      needId: resolvedNeedId,
      targetAmount: goal || null,
      feePercent: input.feePercent ?? 0,
      refundPolicy: input.refundPolicy || null,
      deliveryDate: input.deliveryDate ? new Date(input.deliveryDate) : null,
      rewards: (input.rewards as object) ?? undefined,
      milestones: (input.milestones as object) ?? undefined,
      metadata: { ...input, needSlug: needSlug || undefined, ...hamrahi } as object,
    },
  });
}
