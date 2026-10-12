import { Prisma, ReviewStatus, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { getPlusV2Plan, type PlusV2WorkspaceBenefits } from "@/lib/revenue/plus-v2-contract";
import { plusV2MonthlyQuotaWindow, isEffectiveV2Subscription, type PlusV2SubscriptionSnapshot } from "@/lib/revenue/plus-v2-access";

export type GrowthKind = "boost" | "linkedin" | "article" | "followers" | "consultation";
export const GROWTH_KINDS: readonly GrowthKind[] = ["boost", "linkedin", "article", "followers", "consultation"];
type Db = Prisma.TransactionClient;

export class GrowthV2Error extends Error {
  constructor(readonly code: string, message: string, readonly httpStatus = 400) {
    super(message);
    this.name = "GrowthV2Error";
  }
}
export const growthV2Enabled = () => process.env.RAWAG_PLUS_V2_GROWTH_ENABLED === "true";
const guard = () => {
  if (!growthV2Enabled()) throw new GrowthV2Error("PHASE4_DISABLED", "خدمات رشد هنوز برای این محیط فعال نشده‌اند.", 409);
};
const required = (raw: unknown, max: number, name: string) => {
  if (typeof raw !== "string") throw new GrowthV2Error("INVALID_INPUT", `${name} معتبر نیست.`);
  const value = raw.trim();
  if (!value || value.length > max) throw new GrowthV2Error("INVALID_INPUT", `${name} حداکثر ${max} نویسه است.`);
  return value;
};
const kindOf = (raw: unknown): GrowthKind => {
  if (!GROWTH_KINDS.includes(raw as GrowthKind)) throw new GrowthV2Error("INVALID_KIND", "نوع خدمت مشخص نیست.");
  return raw as GrowthKind;
};
const validUrl = (raw: unknown) => {
  const value = required(raw, 500, "لینک مستند");
  try { const url = new URL(value); if (url.protocol !== "https:" || !url.hostname.includes(".")) throw Error(); return url.toString(); }
  catch { throw new GrowthV2Error("INVALID_URL", "لینک باید HTTPS معتبر باشد."); }
};
const boundedInt = (raw: unknown, min: number, max: number, name: string) => {
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < min || raw > max)
    throw new GrowthV2Error("INVALID_NUMBER", `${name} باید بین ${min} و ${max} باشد.`);
  return raw;
};
export const growthQuotaStatusCounts = (status: string) =>
  status === "pending" || status === "approved" || status === "scheduled" || status === "fulfilled";
export const growthMonthsBack = (date: Date, months: number) => {
  const year = date.getUTCFullYear(), month = date.getUTCMonth() - months;
  const first = new Date(Date.UTC(year, month, 1, date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()));
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate());
  first.setUTCDate(day);
  return first;
};
export function hasContinuousGrowthAccess(rows: readonly PlusV2SubscriptionSnapshot[], now: Date, months = 3) {
  const cutoff = growthMonthsBack(now, months);
  let coveredUntil = now;
  const eligible = rows.filter((row) =>
    (row.planKey === "growth" || row.planKey === "peak") &&
    ["active", "trialing", "expired"].includes(row.status) &&
    row.workspaceId && row.currentPeriodEnd > cutoff && row.currentPeriodStart <= now
  ).sort((a, b) => b.currentPeriodEnd.getTime() - a.currentPeriodEnd.getTime());
  while (coveredUntil > cutoff) {
    const covering = eligible.filter((row) => row.currentPeriodStart <= coveredUntil && row.currentPeriodEnd >= coveredUntil);
    if (!covering.length) return false;
    const earliest = covering.reduce((a, b) => a.currentPeriodStart < b.currentPeriodStart ? a : b);
    if (earliest.currentPeriodStart >= coveredUntil) return false;
    coveredUntil = earliest.currentPeriodStart;
  }
  return true;
}
async function assertMaker(userId: string, workspaceId: string) {
  const member = await getWorkspaceMembership(userId, workspaceId);
  if (!member || member.status !== "active" || member.workspace.status !== "active" || !canManageWorkspaceContent(member.role))
    throw new GrowthV2Error("WORKSPACE_FORBIDDEN", "به این فضای کاری اجازه مدیریت نداری.", 403);
}
const periodSelect = { id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
  billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true } as const;
async function entitlement(db: Db, workspaceId: string, now: Date) {
  const rows = await db.plusV2Subscription.findMany({
    where: { workspaceId, planKey: { in: ["growth", "peak"] }, currentPeriodStart: { lte: now },
      currentPeriodEnd: { gt: now }, status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] } },
    select: periodSelect,
  });
  const current = (rows as PlusV2SubscriptionSnapshot[]).filter(row => isEffectiveV2Subscription(row, now));
  const grant = current.find(r => r.planKey === "peak") ?? current.find(r => r.planKey === "growth");
  if (!grant) throw new GrowthV2Error("PLAN_REQUIRED", "برای این خدمت اشتراک رشد یا اوج فعال لازم است.", 403);
  const window = plusV2MonthlyQuotaWindow(grant, now);
  if (!window) throw new GrowthV2Error("PLAN_EXPIRED", "دوره اشتراک معتبر نیست.", 403);
  return { grant, window, limits: getPlusV2Plan(grant.planKey)!.workspace };
}
function typeLimits(kind: GrowthKind, limits: PlusV2WorkspaceBenefits) {
  if (kind === "boost") return limits.sevenDayBoostsPerMonth;
  if (kind === "linkedin") return limits.linkedinPostsPerMonth;
  if (kind === "article") return limits.articlesPerPeriod;
  if (kind === "followers") return limits.followerCampaignsPerMonth;
  return limits.consultationMinutesPerMonth > 0 ? 1 : 0;
}
export async function reserveGrowthService(input: {
  userId: string; workspaceId: string; kind: unknown; idempotencyKey: unknown;
  brief: unknown; productId?: unknown; requestedRecipients?: unknown; consentConfirmed?: unknown;
}) {
  guard();
  const workspaceId = required(input.workspaceId, 100, "فضای کاری");
  await assertMaker(input.userId, workspaceId);
  const kind = kindOf(input.kind);
  const brief = required(input.brief, 1500, "توضیحات درخواست");
  const key = required(input.idempotencyKey, 80, "شناسه درخواست");
  if (!/^[A-Za-z0-9_-]{12,80}$/.test(key)) throw new GrowthV2Error("INVALID_KEY", "شناسه درخواست معتبر نیست.");
  const productId = typeof input.productId === "string" ? input.productId.trim() : "";
  if ((kind === "boost" || kind === "followers") && !productId)
    throw new GrowthV2Error("PRODUCT_REQUIRED", "برای این خدمت محصول منتشرشده انتخاب کن.");
  const requestedRecipients = kind === "followers"
    ? boundedInt(input.requestedRecipients, 1, 2000, "ظرفیت کمپین")
    : 0;
  if (kind === "followers" && input.consentConfirmed !== true)
    throw new GrowthV2Error("CONSENT_REQUIRED", "تأیید رعایت رضایت دریافت‌کنندگان لازم است.");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-v2-growth:${workspaceId}`}))`;
    const freshMember = await tx.workspaceMember.findUnique({ where: {
      workspaceId_userId: { workspaceId, userId: input.userId } },
      include: { workspace: { select: { status: true } } },
    });
    if (!freshMember || freshMember.status !== "active" || freshMember.workspace.status !== "active"
      || !canManageWorkspaceContent(freshMember.role))
      throw new GrowthV2Error("WORKSPACE_FORBIDDEN", "مجوز مدیریت این فضای کاری تغییر کرده است.", 403);
    const duplicate = await tx.plusV2GrowthRequest.findUnique({ where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key } } });
    if (duplicate) {
      if (duplicate.requestedByUserId !== input.userId || duplicate.kind !== kind)
        throw new GrowthV2Error("KEY_REUSED", "این شناسه درخواست قبلاً استفاده شده است.", 409);
      return { id: duplicate.id, status: duplicate.status, duplicate: true };
    }
    const now = new Date();
    const { grant, window, limits } = await entitlement(tx, workspaceId, now);
    const limit = typeLimits(kind, limits);
    if (!limit) throw new GrowthV2Error("SERVICE_UNAVAILABLE", "این خدمت در پلن فعلی وجود ندارد.", 403);
    if (productId) {
      const product = await tx.product.findUnique({ where: { id: productId }, select: { ownerWorkspaceId: true, status: true } });
      if (!product || product.ownerWorkspaceId !== workspaceId || product.status !== ReviewStatus.published)
        throw new GrowthV2Error("INVALID_PRODUCT", "محصول منتشرشده متعلق به این فضای کاری پیدا نشد.", 403);
    }
    const activeStatuses = ["pending", "approved", "scheduled", "fulfilled"];
    const criteria = { workspaceId, kind, status: { in: activeStatuses } };
    let from = window.start;
    if (kind === "article") {
      const history = await tx.plusV2Subscription.findMany({
        where: { workspaceId, planKey: { in: ["growth", "peak"] }, currentPeriodEnd: { gt: growthMonthsBack(now, 3) },
          currentPeriodStart: { lte: now }, status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing, SubscriptionStatus.expired] } },
        select: periodSelect,
      });
      if (grant.planKey === "growth" && !hasContinuousGrowthAccess(history as PlusV2SubscriptionSnapshot[], now))
        throw new GrowthV2Error("THREE_MONTH_RULE", "مقاله رشد پس از سه ماه عضویت پیوسته قابل درخواست است.", 403);
      from = grant.planKey === "peak" ? window.start : growthMonthsBack(now, 3);
    }
    const existing = await tx.plusV2GrowthRequest.findMany({
      where: { ...criteria, ...(kind === "article" && grant.planKey === "growth"
        ? { createdAt: { gte: from, lte: now } }
        : { quotaStart: { gte: from, lte: now } }) },
      select: { reservedUnits: true, requestedRecipients: true },
    });
    if (existing.length >= limit)
      throw new GrowthV2Error("MONTHLY_QUOTA_USED", "سهمیه این خدمت در دوره فعلی مصرف شده است.", 409);
    if (kind === "followers") {
      const campaigns = await tx.plusV2GrowthRequest.findMany({
        where: { workspaceId, kind: "followers", quotaStart: { gte: window.start, lte: now }, status: { in: activeStatuses } },
        select: { requestedRecipients: true, deliveredRecipients: true, status: true },
      });
      const usedRecipients = campaigns.reduce((sum, row) => sum +
        (row.status === "fulfilled" ? row.deliveredRecipients : row.requestedRecipients), 0);
      if (requestedRecipients > limits.followerRecipientsPerMonth - usedRecipients)
        throw new GrowthV2Error("RECIPIENT_QUOTA", "ظرفیت ارسال این ماه برای درخواست جدید کافی نیست.", 409);
    }
    const reservedUnits = kind === "consultation" ? limits.consultationMinutesPerMonth : 1;
    const created = await tx.plusV2GrowthRequest.create({ data: {
      workspaceId, subscriptionId: grant.id, requestedByUserId: input.userId,
      idempotencyKey: key, kind, status: "pending", brief,
      quotaStart: window.start, quotaEnd: window.end, reservedUnits,
      requestedRecipients, consentConfirmed: kind === "followers",
      productId: productId || null,
    }, select: { id: true, status: true, createdAt: true } });
    await tx.plusV2GrowthAudit.create({ data: { requestId: created.id, actorUserId: input.userId,
      eventType: "quota_reserved", details: { kind, reservedUnits, requestedRecipients } } });
    return { ...created, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 });
}
export async function growthWorkspaceOverview(input: { userId: string; workspaceId: string }) {
  guard();
  await assertMaker(input.userId, input.workspaceId);
  const now = new Date();
  const current = await prisma.plusV2Subscription.findMany({ where: {
    workspaceId: input.workspaceId, planKey: { in: ["growth", "peak"] },
    status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
    currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now },
  }, select: periodSelect });
  const grant = (current as PlusV2SubscriptionSnapshot[]).filter(r => isEffectiveV2Subscription(r, now))
    .sort((a, b) => a.planKey === "peak" ? -1 : b.planKey === "peak" ? 1 : 0)[0];
  const limits = getPlusV2Plan(grant?.planKey || "free")!.workspace;
  const requestRows = await prisma.plusV2GrowthRequest.findMany({
    where: { workspaceId: input.workspaceId }, orderBy: { createdAt: "desc" }, take: 75,
    select: { id: true, kind: true, status: true, brief: true, productId: true, requestedRecipients: true,
      deliveredRecipients: true, reservedUnits: true, scheduledStart: true, scheduledEnd: true,
      quotaStart: true, quotaEnd: true, proofUrl: true, adminNote: true, createdAt: true },
  });
  const products = await prisma.product.findMany({ where: { ownerWorkspaceId: input.workspaceId, status: ReviewStatus.published },
    orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, slug: true, title: true } });
  return { plan: grant?.planKey || "free", limits, products, requests: requestRows };
}
export async function cancelGrowthRequest(input: { userId: string; workspaceId: string; requestId: string }) {
  guard();
  await assertMaker(input.userId, input.workspaceId);
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-v2-growth:${input.workspaceId}`}))`;
    const member = await tx.workspaceMember.findUnique({ where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId } },
      include: { workspace: { select: { status: true } } },
    });
    if (!member || member.status !== "active" || member.workspace.status !== "active"
      || !canManageWorkspaceContent(member.role))
      throw new GrowthV2Error("WORKSPACE_FORBIDDEN", "مجوز مدیریت این فضای کاری تغییر کرده است.", 403);
    const record = await tx.plusV2GrowthRequest.findFirst({ where: { id: input.requestId, workspaceId: input.workspaceId } });
    if (!record) throw new GrowthV2Error("NOT_FOUND", "درخواست پیدا نشد.", 404);
    const cancellable = record.status === "pending" ||
      (record.status === "scheduled" && record.kind === "consultation"
        && Boolean(record.scheduledStart && record.scheduledStart.getTime() - Date.now() >= 86_400_000));
    if (!cancellable) throw new GrowthV2Error("CANNOT_CANCEL", "این درخواست وارد مرحله اجرا شده است و از پنل قابل لغو نیست.", 409);
    const updated = await tx.plusV2GrowthRequest.update({ where: { id: record.id }, data: { status: "canceled" } });
    await tx.plusV2GrowthAudit.create({ data: { requestId: record.id, actorUserId: input.userId,
      eventType: "canceled_before_fulfillment" } });
    return { id: updated.id, status: updated.status };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export async function setGrowthAudienceConsent(input: { userId: string; workspaceId: string; optIn: boolean }) {
  guard();
  const workspaceId = required(input.workspaceId, 100, "فضای کاری");
  return prisma.$transaction(async tx => {
    const workspace = await tx.workspace.findUnique({ where: { id: workspaceId }, select: { status: true } });
    if (!workspace || workspace.status !== "active") throw new GrowthV2Error("WORKSPACE_UNAVAILABLE", "این صفحه در دسترس نیست.", 404);
    if (input.optIn) {
      const follow = await tx.workspaceFollower.findUnique({ where: { workspaceId_userId: { workspaceId, userId: input.userId } } });
      if (!follow) throw new GrowthV2Error("FOLLOW_REQUIRED", "برای دریافت معرفی‌ها ابتدا این سازنده را دنبال کن.", 403);
    }
    const now = new Date();
    return tx.plusV2GrowthConsent.upsert({
      where: { workspaceId_userId: { workspaceId, userId: input.userId } },
      create: { workspaceId, userId: input.userId, optedIn: input.optIn,
        consentAt: input.optIn ? now : null, revokedAt: input.optIn ? null : now },
      update: { optedIn: input.optIn, consentAt: input.optIn ? now : null,
        revokedAt: input.optIn ? null : now },
      select: { optedIn: true, consentAt: true, revokedAt: true },
    });
  });
}
export async function growthAudienceConsentState(userId: string, workspaceId: string) {
  if (!growthV2Enabled()) return { optedIn: false, enabled: false };
  const [consent, follow] = await Promise.all([
    prisma.plusV2GrowthConsent.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { optedIn: true } }),
    prisma.workspaceFollower.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { id: true } }),
  ]);
  return { optedIn: Boolean(consent?.optedIn && follow), following: Boolean(follow), enabled: true };
}
export async function adminGrowthQueue() {
  guard();
  return prisma.plusV2GrowthRequest.findMany({ where: { status: { in: ["pending", "approved", "scheduled"] } },
    orderBy: { createdAt: "asc" }, take: 100,
    select: { id: true, workspaceId: true, requestedByUserId: true, productId: true, kind: true,
      status: true, brief: true, reservedUnits: true, requestedRecipients: true,
      deliveredRecipients: true, quotaStart: true, quotaEnd: true, scheduledStart: true, scheduledEnd: true, createdAt: true },
  });
}
export async function reviewGrowthService(input: {
  requestId: string; action: "reject" | "approve" | "schedule" | "complete";
  actorAdminId: string; startAt?: unknown; proofUrl?: unknown; note?: unknown;
}) {
  guard();
  const requestId = required(input.requestId, 100, "شناسه درخواست");
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (note.length > 1600) throw new GrowthV2Error("INVALID_NOTE", "توضیح طولانی است.");
  const proofUrl = input.proofUrl ? validUrl(input.proofUrl) : null;
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"plus-v2-growth-review:" + requestId}))`;
    const row = await tx.plusV2GrowthRequest.findUnique({ where: { id: requestId } });
    if (!row) throw new GrowthV2Error("NOT_FOUND", "درخواست پیدا نشد.", 404);
    if (!["pending", "approved", "scheduled"].includes(row.status))
      throw new GrowthV2Error("INVALID_TRANSITION", "وضعیت درخواست اجازه این تغییر را نمی‌دهد.", 409);
    let status = row.status, scheduledStart: Date | null | undefined, scheduledEnd: Date | null | undefined;
    if (input.action === "reject") {
      if (!["pending", "approved"].includes(row.status) || row.deliveredRecipients > 0 || !note)
        throw new GrowthV2Error("REJECT_REASON", "فقط درخواست انجام‌نشده با دلیل قابل رد است.", 409);
      status = "rejected";
    } else if (input.action === "approve") {
      if (row.status !== "pending" || row.kind === "boost" || row.kind === "consultation")
        throw new GrowthV2Error("INVALID_TRANSITION", "این خدمت باید با تاریخ اجرا زمان‌بندی شود.", 409);
      status = "approved";
    } else if (input.action === "schedule") {
      if (row.status !== "pending" || !["boost", "consultation"].includes(row.kind))
        throw new GrowthV2Error("INVALID_TRANSITION", "زمان‌بندی برای این درخواست مجاز نیست.", 409);
      scheduledStart = new Date(typeof input.startAt === "string" ? input.startAt : "");
      if (!Number.isFinite(scheduledStart.getTime()) || scheduledStart.getTime() < Date.now() + 3_600_000
        || scheduledStart.getTime() > Date.now() + 90 * 86_400_000)
        throw new GrowthV2Error("INVALID_TIME", "زمان شروع باید بین یک ساعت و ۹۰ روز آینده باشد.");
      const duration = row.kind === "boost" ? 7 * 86_400_000 : row.reservedUnits * 60_000;
      scheduledEnd = new Date(scheduledStart.getTime() + duration);
      if (row.kind === "boost") {
        const product = row.productId ? await tx.product.findUnique({ where: { id: row.productId },
          select: { status: true, ownerWorkspaceId: true } }) : null;
        if (!product || product.status !== ReviewStatus.published || product.ownerWorkspaceId !== row.workspaceId)
          throw new GrowthV2Error("PRODUCT_CHANGED", "این محصول دیگر امکان بوست ندارد.", 409);
      }
      const name = row.kind === "boost" ? "RAWAG_PLUS_V2_BOOST_SLOTS" : "RAWAG_PLUS_V2_CONSULTATION_SLOTS";
      const limit = Number(process.env[name]);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
        throw new GrowthV2Error("CAPACITY_NOT_CONFIGURED", "ظرفیت این خدمت باید ابتدا در تنظیمات محیط تعیین شود.", 409);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-v2-growth-slot:${row.kind}`}))`;
      const overlap = await tx.plusV2GrowthRequest.count({ where: { kind: row.kind,
        status: { in: ["scheduled", "fulfilled"] },
        scheduledStart: { lt: scheduledEnd }, scheduledEnd: { gt: scheduledStart } } });
      if (overlap >= limit) throw new GrowthV2Error("SLOT_FULL", "ظرفیت زمان انتخاب‌شده پر است.", 409);
      status = "scheduled";
    } else {
      if (row.kind === "followers" || row.status === "pending") throw new GrowthV2Error("INVALID_TRANSITION", "کمپین فقط با رسید ارسال واقعی بسته می‌شود.", 409);
      if (row.kind === "boost" && row.scheduledEnd && row.scheduledEnd > new Date())
        throw new GrowthV2Error("SERVICE_RUNNING", "بازه بوست هنوز پایان نیافته است.", 409);
      if ((row.kind === "linkedin" || row.kind === "article") && !proofUrl)
        throw new GrowthV2Error("PROOF_REQUIRED", "لینک انتشار واقعی باید ثبت شود.");
      if (row.kind === "consultation" && row.scheduledEnd && row.scheduledEnd > new Date())
        throw new GrowthV2Error("SERVICE_RUNNING", "جلسه هنوز پایان نیافته است.", 409);
      status = "fulfilled";
    }
    const updated = await tx.plusV2GrowthRequest.update({ where: { id: row.id }, data: {
      status, adminNote: note || row.adminNote, proofUrl: proofUrl || row.proofUrl,
      scheduledStart, scheduledEnd, reviewedByAdminId: input.actorAdminId, reviewedAt: new Date(),
    }, select: { id: true, status: true } });
    await tx.plusV2GrowthAudit.create({ data: { requestId, actorAdminId: input.actorAdminId,
      eventType: input.action, details: { from: row.status, to: status, note, proofUrl } } });
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 });
}
export async function deliverFollowerCampaign(input: { requestId: string; actorAdminId: string }) {
  guard();
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-v2-growth-campaign:${input.requestId}`}))`;
    const request = await tx.plusV2GrowthRequest.findUnique({ where: { id: input.requestId } });
    if (!request || request.kind !== "followers" || request.status !== "approved" || !request.consentConfirmed)
      throw new GrowthV2Error("INVALID_CAMPAIGN", "کمپین تأییدشده برای ارسال پیدا نشد.", 409);
    const currentProduct = request.productId ? await tx.product.findUnique({ where: { id: request.productId },
      select: { slug: true, title: true, status: true, ownerWorkspaceId: true } }) : null;
    if (!currentProduct || currentProduct.status !== ReviewStatus.published || currentProduct.ownerWorkspaceId !== request.workspaceId)
      throw new GrowthV2Error("PRODUCT_CHANGED", "محصول کمپین دیگر منتشرشده و متعلق به سازنده نیست.", 409);
    const page = await tx.plusV2GrowthConsent.findMany({
      where: { workspaceId: request.workspaceId, optedIn: true,
        ...(request.deliveryCursor ? { userId: { gt: request.deliveryCursor } } : {}) },
      select: { userId: true }, orderBy: { userId: "asc" }, take: 50,
    });
    const userIds = page.map(x => x.userId);
    const [followers, users, prefs, delivered] = await Promise.all([
      tx.workspaceFollower.findMany({ where: { workspaceId: request.workspaceId, userId: { in: userIds } },
        select: { userId: true } }),
      tx.user.findMany({ where: { id: { in: userIds }, status: "active" }, select: { id: true } }),
      tx.notificationPreference.findMany({ where: { userId: { in: userIds } }, select: { userId: true, settings: true } }),
      tx.plusV2GrowthDelivery.findMany({ where: { requestId: request.id, userId: { in: userIds } }, select: { userId: true } }),
    ]);
    const followerSet = new Set(followers.map(x => x.userId));
    const userSet = new Set(users.map(x => x.id));
    const deliveredSet = new Set(delivered.map(x => x.userId));
    const settingsMap = new Map(prefs.map(x => [x.userId, x.settings]));
    const remaining = Math.max(0, request.requestedRecipients - request.deliveredRecipients);
    const eligible = userIds.filter(id => {
      if (!followerSet.has(id) || !userSet.has(id) || deliveredSet.has(id)) return false;
      const settings = settingsMap.get(id);
      if (!settings || typeof settings !== "object" || Array.isArray(settings)) return true;
      const channels = (settings as Record<string, unknown>).channels;
      return !(channels && typeof channels === "object" && !Array.isArray(channels)
        && (channels as Record<string, unknown>).in_app === false);
    }).slice(0, remaining);
    if (eligible.length) {
      const consentNow = await tx.plusV2GrowthConsent.findMany({
        where: { workspaceId: request.workspaceId, optedIn: true, userId: { in: eligible } }, select: { userId: true },
      });
      const confirmed = consentNow.map(x => x.userId);
      await tx.notification.createMany({ data: confirmed.map(userId => ({
        userId, type: "product", title: "معرفی محصول از سازنده‌ای که دنبال می‌کنی",
        body: currentProduct.title.slice(0, 180), entityType: "product",
        entitySlug: currentProduct.slug, targetHref: `/products/${encodeURIComponent(currentProduct.slug)}`,
        dedupeKey: `plus-v2:growth:${request.id}:${userId}`,
      })), skipDuplicates: true });
      await tx.plusV2GrowthDelivery.createMany({ data: confirmed.map(userId => ({ requestId: request.id, userId })), skipDuplicates: true });
    }
    const cursor = page.length ? page[page.length - 1].userId : request.deliveryCursor;
    const nextCount = request.deliveredRecipients + eligible.length;
    const finished = page.length < 50 || nextCount >= request.requestedRecipients;
    await tx.plusV2GrowthRequest.update({ where: { id: request.id }, data: {
      deliveredRecipients: nextCount, deliveryCursor: cursor, status: finished ? "fulfilled" : "approved",
      ...(finished ? { reviewedByAdminId: input.actorAdminId, reviewedAt: new Date() } : {}),
    } });
    await tx.plusV2GrowthAudit.create({ data: { requestId: request.id, actorAdminId: input.actorAdminId,
      eventType: finished ? "delivery_completed" : "delivery_batch", details: { delivered: eligible.length, scanned: page.length } } });
    return { delivered: eligible.length, totalDelivered: nextCount, finished };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });
}
export async function publicActiveGrowthBoosts(now = new Date()) {
  if (!growthV2Enabled()) return [];
  const rows = await prisma.plusV2GrowthRequest.findMany({
    where: { kind: "boost", status: "scheduled", scheduledStart: { lte: now }, scheduledEnd: { gt: now } },
    orderBy: { scheduledStart: "asc" }, take: 30,
    select: { productId: true, workspaceId: true, id: true },
  });
  const products = await prisma.product.findMany({
    where: { id: { in: rows.map(x => x.productId).filter((v): v is string => Boolean(v)) },
      status: ReviewStatus.published },
    select: { id: true, slug: true, title: true, tagline: true, coverImage: true, ownerWorkspaceId: true },
  });
  const lookup = new Map(products.map(p => [p.id, p]));
  return rows.flatMap(row => { const p = row.productId ? lookup.get(row.productId) : null;
    return p && p.ownerWorkspaceId === row.workspaceId ? [{ id: row.id, slug: p.slug, title: p.title,
      tagline: p.tagline, coverImage: p.coverImage }] : [];
  });
}
