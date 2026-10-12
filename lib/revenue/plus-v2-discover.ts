import { Prisma, ReviewStatus, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { getPlusV2Plan } from "@/lib/revenue/plus-v2-contract";
import { isEffectiveV2Subscription, plusV2MonthlyQuotaWindow, type PlusV2SubscriptionSnapshot } from "@/lib/revenue/plus-v2-access";

export class DiscoverV2Error extends Error {
  constructor(readonly code: string, message: string, readonly httpStatus = 400) {
    super(message);
    this.name = "DiscoverV2Error";
  }
}
export const discoverV2Enabled = () => process.env.RAWAG_PLUS_V2_DISCOVER_ENABLED === "true";
const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max + 1) : "";
const required = (value: unknown, max: number, label: string) => {
  const result = text(value, max);
  if (!result || result.length > max) throw new DiscoverV2Error("INVALID_INPUT", `${label} باید بین ۱ تا ${max.toLocaleString("fa-IR")} نویسه باشد.`);
  return result;
};
const date = (value: unknown) => {
  const parsed = typeof value === "string" ? new Date(value) : new Date(NaN);
  if (!Number.isFinite(parsed.getTime())) throw new DiscoverV2Error("INVALID_DATE", "تاریخ واردشده معتبر نیست.");
  return parsed;
};
export const normalizeDiscoverBudget = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 2_147_483_647)
    throw new DiscoverV2Error("INVALID_BUDGET", "بودجه معتبر نیست.");
  return value;
};
const disabled = () => {
  if (!discoverV2Enabled()) throw new DiscoverV2Error("PHASE3_DISABLED", "امکانات کشف در این محیط هنوز فعال نشده‌اند.", 409);
};
type V2Row = PlusV2SubscriptionSnapshot;
export async function accountDiscoverState(userId: string, now = new Date()) {
  const zero = getPlusV2Plan("free")!.account;
  if (!discoverV2Enabled()) return { account: zero, subscriptions: [] as V2Row[], quotaGrant: null as V2Row | null };
  const rows = await prisma.plusV2Subscription.findMany({
    where: { ownerUserId: userId, status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
    select: { id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
      billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true },
  });
  const active = (rows as V2Row[]).filter((row) => isEffectiveV2Subscription(row, now));
  const benefits = active.map((row) => getPlusV2Plan(row.planKey)!.account);
  const account = {
    earlyPrivateMessages: benefits.some((item) => item.earlyPrivateMessages),
    partnerOffers: benefits.some((item) => item.partnerOffers),
    productSelectionRequestsPerMonth: Math.max(0, ...benefits.map((item) => item.productSelectionRequestsPerMonth)),
    personalNotifications: benefits.some((item) => item.personalNotifications),
    adFree: benefits.some((item) => item.adFree),
    prioritySupport: benefits.some((item) => item.prioritySupport),
  };
  const quotaGrant = active.find((row) => row.planKey === "peak") ?? active.find((row) => row.planKey === "discover") ?? null;
  return { account, subscriptions: active, quotaGrant };
}
export async function assertAccountBenefit(userId: string, key: "earlyPrivateMessages" | "partnerOffers" | "personalNotifications") {
  disabled();
  const state = await accountDiscoverState(userId);
  if (!state.account[key]) throw new DiscoverV2Error("PLAN_REQUIRED", "این امکان به اشتراک کشف یا اوج نیاز دارد.", 403);
  return state;
}

async function productBySlug(slug: string) {
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { id: true, slug: true, title: true, status: true, stage: true, publishedAt: true,
      metadata: true, ownerWorkspaceId: true, creatorId: true },
  });
  if (!product || !product.ownerWorkspaceId || !(product.status === ReviewStatus.approved || product.status === ReviewStatus.published)) {
    throw new DiscoverV2Error("PRODUCT_UNAVAILABLE", "محصول تأییدشده پیدا نشد.", 404);
  }
  return product;
}
function isUpcomingProduct(product: { status: ReviewStatus; metadata: unknown }, now = new Date()) {
  const meta = product.metadata && typeof product.metadata === "object" && !Array.isArray(product.metadata)
    ? product.metadata as Record<string, unknown> : {};
  const launchAt = typeof meta.launchAt === "string" ? new Date(meta.launchAt) : new Date(NaN);
  return Number.isFinite(launchAt.getTime()) && launchAt.getTime() > now.getTime();
}
async function assertMaker(userId: string, workspaceId: string) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active" || !canManageWorkspaceContent(membership.role)) {
    throw new DiscoverV2Error("MAKER_FORBIDDEN", "اجازه مدیریت این محصول را نداری.", 403);
  }
}
export async function updateDiscoverChatSetting(input: { userId: string; slug: string; preLaunchEnabled: boolean; postLaunchEnabled: boolean }) {
  disabled();
  const product = await productBySlug(input.slug);
  await assertMaker(input.userId, product.ownerWorkspaceId!);
  return prisma.plusV2ChatSetting.upsert({
    where: { productId: product.id },
    create: { productId: product.id, workspaceId: product.ownerWorkspaceId!,
      preLaunchEnabled: input.preLaunchEnabled, postLaunchEnabled: input.postLaunchEnabled, updatedByUserId: input.userId },
    update: { workspaceId: product.ownerWorkspaceId!, preLaunchEnabled: input.preLaunchEnabled, postLaunchEnabled: input.postLaunchEnabled, updatedByUserId: input.userId },
    select: { preLaunchEnabled: true, postLaunchEnabled: true },
  });
}
export async function discoverChatVisibility(input: { slug: string; viewerUserId: string | null }) {
  if (!discoverV2Enabled()) return { visible: false, reason: "disabled" };
  const product = await productBySlug(input.slug);
  const setting = await prisma.plusV2ChatSetting.findUnique({ where: { productId: product.id } });
  const upcoming = isUpcomingProduct(product);
  if (!setting || setting.workspaceId !== product.ownerWorkspaceId || !(upcoming ? setting.preLaunchEnabled : setting.postLaunchEnabled))
    return { visible: false, reason: "maker_opt_out" };
  if (!upcoming) return { visible: true, requiresPlan: false, slug: product.slug };
  if (!input.viewerUserId) return { visible: true, requiresPlan: true, slug: product.slug };
  const state = await accountDiscoverState(input.viewerUserId);
  return { visible: true, requiresPlan: !state.account.earlyPrivateMessages, slug: product.slug };
}
export async function sendDiscoverChat(input: { userId: string; slug: string; body: unknown }) {
  disabled();
  const body = required(input.body, 2000, "پیام");
  const product = await productBySlug(input.slug);
  const membership = await getWorkspaceMembership(input.userId, product.ownerWorkspaceId!);
  const isMaker = Boolean(membership?.status === "active" && membership.workspace.status === "active" && canManageWorkspaceContent(membership.role));
  if (isMaker) throw new DiscoverV2Error("THREAD_REQUIRED", "برای پاسخ سازنده شناسه گفت‌وگو را انتخاب کن.", 400);
  const setting = await prisma.plusV2ChatSetting.findUnique({ where: { productId: product.id } });
  const upcoming = isUpcomingProduct(product);
  if (!setting || setting.workspaceId !== product.ownerWorkspaceId || !(upcoming ? setting.preLaunchEnabled : setting.postLaunchEnabled)) {
    throw new DiscoverV2Error("MAKER_OPT_OUT", "سازنده گفت‌وگوی خصوصی را برای این مرحله فعال نکرده است.", 403);
  }
  if (upcoming) await assertAccountBenefit(input.userId, "earlyPrivateMessages");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-discover-thread:${product.id}:${input.userId}`}))`;
    const fresh = await tx.product.findUnique({ where: { id: product.id }, select: { metadata: true, status: true, ownerWorkspaceId: true } });
    if (!fresh || fresh.ownerWorkspaceId !== product.ownerWorkspaceId ||
        !(fresh.status === ReviewStatus.approved || fresh.status === ReviewStatus.published))
      throw new DiscoverV2Error("PRODUCT_CHANGED", "وضعیت محصول تغییر کرده است؛ دوباره تلاش کن.", 409);
    const latest = await tx.plusV2ChatSetting.findUnique({ where: { productId: product.id } });
    const future = isUpcomingProduct(fresh);
    if (!latest || latest.workspaceId !== fresh.ownerWorkspaceId || !(future ? latest.preLaunchEnabled : latest.postLaunchEnabled))
      throw new DiscoverV2Error("MAKER_OPT_OUT", "گفت‌وگو توسط سازنده بسته شده است.", 403);
    if (future) {
      const now = new Date();
      const grants = await tx.plusV2Subscription.findMany({ where: {
        ownerUserId: input.userId, planKey: { in: ["discover", "peak"] },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now },
      }, select: { id: true } });
      if (!grants.length) throw new DiscoverV2Error("PLAN_EXPIRED", "برای گفت‌وگوی پیش از عرضه، اشتراک کشف یا اوج فعال لازم است.", 403);
    }
    const thread = await tx.plusV2ChatThread.upsert({
      where: { productId_buyerUserId: { productId: product.id, buyerUserId: input.userId } },
      create: { productId: product.id, workspaceId: product.ownerWorkspaceId!, buyerUserId: input.userId },
      update: {},
    });
    if (thread.status !== "open") throw new DiscoverV2Error("THREAD_CLOSED", "این گفت‌وگو بسته شده است.", 409);
    const message = await tx.plusV2ChatMessage.create({ data: {
      threadId: thread.id, senderUserId: input.userId, side: "buyer", body,
    } });
    await tx.plusV2ChatThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
    return { threadId: thread.id, messageId: message.id };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export async function replyDiscoverChat(input: { userId: string; threadId: string; body: unknown }) {
  disabled();
  const body = required(input.body, 2000, "پاسخ");
  const thread = await prisma.plusV2ChatThread.findUnique({ where: { id: input.threadId } });
  if (!thread) throw new DiscoverV2Error("NOT_FOUND", "گفت‌وگو پیدا نشد.", 404);
  await assertMaker(input.userId, thread.workspaceId);
  const currentProduct = await prisma.product.findUnique({ where: { id: thread.productId },
    select: { ownerWorkspaceId: true, status: true } });
  if (!currentProduct || currentProduct.ownerWorkspaceId !== thread.workspaceId ||
      currentProduct.status === ReviewStatus.removed || currentProduct.status === ReviewStatus.rejected)
    throw new DiscoverV2Error("THREAD_OWNER_CHANGED", "دسترسی سازنده به این گفت‌وگو دیگر معتبر نیست.", 403);
  return prisma.$transaction(async (tx) => {
    const latest = await tx.plusV2ChatThread.findUnique({ where: { id: input.threadId } });
    if (!latest || latest.status !== "open") throw new DiscoverV2Error("THREAD_CLOSED", "گفت‌وگو بسته شده است.", 409);
    const ownerAtWrite = await tx.product.findUnique({ where: { id: latest.productId },
      select: { ownerWorkspaceId: true, status: true } });
    if (!ownerAtWrite || ownerAtWrite.ownerWorkspaceId !== latest.workspaceId ||
      !(ownerAtWrite.status === ReviewStatus.approved || ownerAtWrite.status === ReviewStatus.published))
      throw new DiscoverV2Error("THREAD_OWNER_CHANGED", "مالکیت محصول تغییر کرده است.", 403);
    const message = await tx.plusV2ChatMessage.create({ data: {
      threadId: thread.id, senderUserId: input.userId, side: "maker", body,
    } });
    await tx.plusV2ChatThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
    return { threadId: thread.id, messageId: message.id };
  });
}
export async function listDiscoverThreads(input: { userId: string; workspaceId?: string }) {
  disabled();
  if (input.workspaceId) {
    await assertMaker(input.userId, input.workspaceId);
    const threads = await prisma.plusV2ChatThread.findMany({ where: { workspaceId: input.workspaceId },
      select: { id: true, productId: true, buyerUserId: true, status: true, updatedAt: true,
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, side: true } } },
      orderBy: { updatedAt: "desc" }, take: 100 });
    const validProducts = await prisma.product.findMany({
      where: { id: { in: threads.map((row) => row.productId) }, ownerWorkspaceId: input.workspaceId,
        status: { in: [ReviewStatus.approved, ReviewStatus.published] } },
      select: { id: true },
    });
    const allowed = new Set(validProducts.map((row) => row.id));
    return threads.filter((row) => allowed.has(row.productId));
  }
  return prisma.plusV2ChatThread.findMany({ where: { buyerUserId: input.userId },
    select: { id: true, productId: true, status: true, updatedAt: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, side: true } } },
    orderBy: { updatedAt: "desc" }, take: 100 });
}
export async function readDiscoverThread(input: { userId: string; threadId: string }) {
  disabled();
  const thread = await prisma.plusV2ChatThread.findUnique({ where: { id: input.threadId },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 250,
      select: { id: true, side: true, body: true, createdAt: true } } } });
  if (!thread) throw new DiscoverV2Error("NOT_FOUND", "گفت‌وگو پیدا نشد.", 404);
  if (thread.buyerUserId !== input.userId) {
    await assertMaker(input.userId, thread.workspaceId);
    const currentProduct = await prisma.product.findUnique({ where: { id: thread.productId },
      select: { ownerWorkspaceId: true, status: true } });
    if (!currentProduct || currentProduct.ownerWorkspaceId !== thread.workspaceId ||
      !(currentProduct.status === ReviewStatus.approved || currentProduct.status === ReviewStatus.published))
      throw new DiscoverV2Error("THREAD_OWNER_CHANGED", "مالکیت محصول تغییر کرده است.", 403);
  }
  return { id: thread.id, productId: thread.productId, status: thread.status, messages: thread.messages };
}

export function normalizeDiscoverCategories(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 8) throw new DiscoverV2Error("INVALID_CATEGORIES", "حداکثر ۸ علاقه‌مندی مشخص کن.");
  const names = value.map((item) => typeof item === "string" ? item.trim() : "");
  if (names.some((name) => !name || name.length > 70) ||
    new Set(names.map((name) => name.toLocaleLowerCase("fa-IR"))).size !== names.length)
    throw new DiscoverV2Error("INVALID_CATEGORIES", "دسته‌ها باید معتبر و غیرتکراری باشند.");
  return names;
}
export async function setDiscoverPreference(input: {
  userId: string; categories: unknown; budgetMin: unknown; budgetMax: unknown; notificationsOptIn: boolean;
}) {
  disabled();
  const categories = normalizeDiscoverCategories(input.categories);
  const budgetMin = normalizeDiscoverBudget(input.budgetMin), budgetMax = normalizeDiscoverBudget(input.budgetMax);
  if (budgetMin !== null && budgetMax !== null && budgetMax < budgetMin)
    throw new DiscoverV2Error("INVALID_BUDGET", "سقف بودجه نباید از حداقل کمتر باشد.");
  if (input.notificationsOptIn) await assertAccountBenefit(input.userId, "personalNotifications");
  return prisma.plusV2DiscoverPreference.upsert({
    where: { userId: input.userId },
    create: { userId: input.userId, categories, budgetMin, budgetMax, notificationsOptIn: input.notificationsOptIn },
    update: { categories, budgetMin, budgetMax, notificationsOptIn: input.notificationsOptIn },
    select: { categories: true, budgetMin: true, budgetMax: true, notificationsOptIn: true },
  });
}
export async function discoverMatches(input: { userId: string; limit?: number }) {
  disabled();
  await assertAccountBenefit(input.userId, "personalNotifications");
  const pref = await prisma.plusV2DiscoverPreference.findUnique({ where: { userId: input.userId } });
  if (!pref?.notificationsOptIn) return [];
  const cats = normalizeDiscoverCategories(pref.categories);
  if (!cats.length) return [];
  return prisma.product.findMany({
    where: { status: ReviewStatus.published, category: { in: cats },
      ...(pref.budgetMin !== null || pref.budgetMax !== null
        ? { priceAmount: {
          ...(pref.budgetMin !== null ? { gte: pref.budgetMin } : {}),
          ...(pref.budgetMax !== null ? { lte: pref.budgetMax } : {}),
        } } : {}) },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    select: { id: true, slug: true, title: true, category: true, priceAmount: true, publishedAt: true },
    take: Math.max(1, Math.min(25, input.limit ?? 10)),
  });
}

export async function createSelectionRequest(input: {
  userId: string; brief: unknown; category?: unknown; budgetMax?: unknown;
}) {
  disabled();
  const brief = required(input.brief, 1600, "توضیح نیاز");
  const category = text(input.category, 70);
  if (category.length > 70) throw new DiscoverV2Error("INVALID_CATEGORY", "عنوان حوزه طولانی است.");
  const budgetMax = normalizeDiscoverBudget(input.budgetMax);
  const state = await accountDiscoverState(input.userId);
  const sub = state.quotaGrant;
  if (!sub || state.account.productSelectionRequestsPerMonth < 1) throw new DiscoverV2Error("PLAN_REQUIRED", "راهنمای انتخاب محصول به اشتراک کشف یا اوج نیاز دارد.", 403);
  const window = plusV2MonthlyQuotaWindow(sub);
  if (!window) throw new DiscoverV2Error("PLAN_EXPIRED", "دوره اشتراک پایان یافته است.", 403);
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-selection:${sub.id}:${window.start.toISOString()}`}))`;
      const now = new Date();
      const active = await tx.plusV2Subscription.findFirst({ where: { id: sub.id,
        ownerUserId: input.userId, planKey: { in: ["discover", "peak"] },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } } });
      if (!active) throw new DiscoverV2Error("PLAN_EXPIRED", "اشتراک معتبر نیست.", 403);
      const actual = plusV2MonthlyQuotaWindow(active as V2Row, now);
      if (!actual || actual.start.getTime() !== window.start.getTime()) throw new DiscoverV2Error("PERIOD_CHANGED", "دوره تغییر کرده؛ دوباره درخواست بده.", 409);
      const existing = await tx.plusV2SelectionRequest.findUnique({
        where: { subscriptionId_windowStart: { subscriptionId: sub.id, windowStart: actual.start } },
      });
      if (existing) throw new DiscoverV2Error("MONTHLY_QUOTA_USED", "در این دوره یک درخواست ثبت کرده‌ای. سهمیه دوره بعد دوباره فعال می‌شود.", 409);
      return tx.plusV2SelectionRequest.create({ data: {
        userId: input.userId, subscriptionId: sub.id,
        windowStart: actual.start, windowEnd: actual.end, brief,
        category: category || null, budgetMax,
      }, select: { id: true, status: true, createdAt: true, windowEnd: true } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      throw new DiscoverV2Error("MONTHLY_QUOTA_USED", "سهمیه این ماه مصرف شده است.", 409);
    throw error;
  }
}
export async function listSelectionRequests(userId: string) {
  disabled();
  return prisma.plusV2SelectionRequest.findMany({ where: { userId },
    orderBy: { createdAt: "desc" }, take: 36,
    select: { id: true, brief: true, category: true, budgetMax: true, status: true, staffReply: true,
      windowStart: true, windowEnd: true, createdAt: true } });
}

export async function createPartnerOffer(input: {
  userId: string; slug: string; title: unknown; terms: unknown;
  capacity: unknown; startsAt: unknown; endsAt: unknown; redemptionCode?: unknown; redemptionUrl?: unknown;
}) {
  disabled();
  const product = await productBySlug(input.slug);
  await assertMaker(input.userId, product.ownerWorkspaceId!);
  const title = required(input.title, 120, "عنوان");
  const terms = required(input.terms, 2000, "شرایط استفاده");
  const capacity = input.capacity;
  if (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < 1 || capacity > 5000)
    throw new DiscoverV2Error("INVALID_CAPACITY", "ظرفیت بین ۱ تا ۵۰۰۰ نفر است.");
  const startsAt = date(input.startsAt), endsAt = date(input.endsAt);
  if (endsAt <= startsAt || endsAt <= new Date()) throw new DiscoverV2Error("INVALID_WINDOW", "بازه زمانی پیشنهاد معتبر نیست.");
  const redemptionCode = text(input.redemptionCode, 120), rawUrl = text(input.redemptionUrl, 500);
  if (redemptionCode.length > 120 || rawUrl.length > 500 || (!redemptionCode && !rawUrl))
    throw new DiscoverV2Error("INVALID_REDEMPTION", "کد معتبر یا لینک استفاده وارد کن.");
  let redemptionUrl: string | null = null;
  if (rawUrl) {
    try { const parsed = new URL(rawUrl); if (parsed.protocol !== "https:" || !parsed.hostname.includes(".")) throw Error("invalid"); redemptionUrl = parsed.toString(); }
    catch { throw new DiscoverV2Error("INVALID_URL", "لینک باید با HTTPS معتبر شروع شود."); }
  }
  return prisma.plusV2PartnerOffer.create({ data: {
    productId: product.id, workspaceId: product.ownerWorkspaceId!, title, terms, capacity,
    startsAt, endsAt, redemptionCode: redemptionCode || null, redemptionUrl,
    status: "pending", createdByUserId: input.userId,
  }, select: { id: true, status: true } });
}
export async function availablePartnerOffers(userId: string) {
  await assertAccountBenefit(userId, "partnerOffers");
  const now = new Date();
  const offers = await prisma.plusV2PartnerOffer.findMany({
    where: { status: "approved", startsAt: { lte: now }, endsAt: { gt: now },
    }, 
    select: { id: true, productId: true, workspaceId: true, title: true, terms: true, capacity: true, used: true, endsAt: true },
    orderBy: { endsAt: "asc" }, take: 50,
  });
  const verifiedProducts = await prisma.product.findMany({
    where: { id: { in: offers.map((item) => item.productId) }, status: ReviewStatus.published },
    select: { id: true, ownerWorkspaceId: true },
  });
  const validProductWorkspaces = new Map(verifiedProducts.map((product) => [product.id, product.ownerWorkspaceId]));
  const available = offers.filter((item) => item.used < item.capacity
    && validProductWorkspaces.get(item.productId) === item.workspaceId);
  const claimed = await prisma.plusV2OfferRedemption.findMany({
    where: { userId, offerId: { in: available.map((item) => item.id) } }, select: { offerId: true },
  });
  const own = new Set(claimed.map((item) => item.offerId));
  return available.map((item) => ({ id: item.id, productId: item.productId, title: item.title, terms: item.terms,
    remaining: item.capacity - item.used, endsAt: item.endsAt, claimed: own.has(item.id) }));
}
export async function redeemPartnerOffer(input: { userId: string; offerId: string }) {
  disabled();
  await assertAccountBenefit(input.userId, "partnerOffers");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-discover-offer:${input.offerId}`}))`;
    const now = new Date();
    const currentGrant = await tx.plusV2Subscription.count({ where: { ownerUserId: input.userId,
      planKey: { in: ["discover", "peak"] }, status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } } });
    if (!currentGrant) throw new DiscoverV2Error("PLAN_EXPIRED", "اشتراک فعال یافت نشد.", 403);
    const offer = await tx.plusV2PartnerOffer.findUnique({ where: { id: input.offerId } });
    if (!offer || offer.status !== "approved" || offer.startsAt > now || offer.endsAt <= now)
      throw new DiscoverV2Error("OFFER_UNAVAILABLE", "این پیشنهاد در دسترس نیست.", 404);
    const product = await tx.product.findUnique({ where: { id: offer.productId },
      select: { status: true, ownerWorkspaceId: true } });
    if (!product || product.status !== ReviewStatus.published || product.ownerWorkspaceId !== offer.workspaceId)
      throw new DiscoverV2Error("OFFER_UNAVAILABLE", "پیشنهاد تأییدشده در دسترس نیست.", 404);
    const existing = await tx.plusV2OfferRedemption.findUnique({
      where: { offerId_userId: { offerId: offer.id, userId: input.userId } } });
    if (!existing) {
      const updated = await tx.plusV2PartnerOffer.updateMany({ where: { id: offer.id, status: "approved",
        used: { lt: offer.capacity }, startsAt: { lte: now }, endsAt: { gt: now } },
        data: { used: { increment: 1 } } });
      if (!updated.count) throw new DiscoverV2Error("OFFER_FULL", "ظرفیت این پیشنهاد تکمیل شده است.", 409);
      await tx.plusV2OfferRedemption.create({ data: { offerId: offer.id, userId: input.userId } });
    }
    return { offerId: offer.id, alreadyClaimed: Boolean(existing),
      redemptionCode: offer.redemptionCode, redemptionUrl: offer.redemptionUrl, terms: offer.terms };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
