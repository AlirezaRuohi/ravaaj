import { Prisma, ReviewStatus, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPlusV2Plan } from "@/lib/revenue/plus-v2-contract";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export type PlusV2FeedbackTarget = "product" | "need" | "campaign";

export class PlusV2FeedbackError extends Error {
  constructor(readonly code: string, message: string, readonly httpStatus = 400) {
    super(message);
    this.name = "PlusV2FeedbackError";
  }
}

export function validFeedbackTarget(type: unknown): type is PlusV2FeedbackTarget {
  return type === "product" || type === "need" || type === "campaign";
}

export function normalizeV2FeedbackChoices(raw: unknown): string[] {
  if (!Array.isArray(raw) || (raw.length < 1 || raw.length > 4)) {
    throw new PlusV2FeedbackError("INVALID_CHOICES", "بین یک تا چهار واکنش مشخص کن.");
  }
  const choices = raw.map((value) => typeof value === "string" ? value.trim() : "");
  if (choices.some((label) => label.length < 2 || label.length > 32)
    || new Set(choices.map((item) => item.toLocaleLowerCase("fa-IR"))).size !== choices.length) {
    throw new PlusV2FeedbackError("INVALID_CHOICES", "نام واکنش‌ها باید متفاوت و بین ۲ تا ۳۲ نویسه باشد.");
  }
  return choices;
}

export function parseV2FeedbackEntry(value: { choiceIndex?: unknown; message?: unknown }, choices: string[], textEnabled: boolean) {
  const choiceIndex = value.choiceIndex === null || value.choiceIndex === undefined ? null : value.choiceIndex;
  if (choiceIndex !== null && (!Number.isInteger(choiceIndex) || Number(choiceIndex) < 0 || Number(choiceIndex) >= choices.length)) {
    throw new PlusV2FeedbackError("INVALID_CHOICE", "گزینه واکنش معتبر نیست.");
  }
  if (typeof value.message !== "string" && value.message !== undefined && value.message !== null) {
    throw new PlusV2FeedbackError("INVALID_MESSAGE", "متن بازخورد معتبر نیست.");
  }
  const message = typeof value.message === "string" ? value.message.trim() : "";
  if (message.length > 2000 || (message.length > 0 && !textEnabled)) {
    throw new PlusV2FeedbackError("INVALID_MESSAGE", "امکان ارسال این متن وجود ندارد.");
  }
  if (choiceIndex === null && !message) throw new PlusV2FeedbackError("EMPTY_FEEDBACK", "یک واکنش یا متن وارد کن.");
  return { choiceIndex: choiceIndex as number | null, choiceLabel: choiceIndex === null ? null : choices[choiceIndex as number], message: message || null };
}

type DB = Prisma.TransactionClient | typeof prisma;

async function fetchTarget(db: DB, type: PlusV2FeedbackTarget, id: string) {
  const where = { OR: [{ id }, { slug: id }] };
  if (type === "product") return db.product.findFirst({ where, select: { id: true, status: true, ownerWorkspaceId: true } });
  if (type === "need") return db.need.findFirst({ where, select: { id: true, status: true, ownerWorkspaceId: true } });
  return db.campaign.findFirst({ where, select: { id: true, status: true, ownerWorkspaceId: true } });
}

function featureEnabled() {
  return process.env.RAWAG_PLUS_V2_FEATURES_ENABLED === "true";
}

async function assertWorkspaceV2Feedback(db: DB, workspaceId: string, now = new Date()) {
  const grants = await db.plusV2Subscription.findMany({
    where: { workspaceId, planKey: { in: ["growth", "peak"] },
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
    select: { planKey: true }, take: 10,
  });
  const plan = getPlusV2Plan(grants.some((g) => g.planKey === "peak") ? "peak"
    : grants.some((g) => g.planKey === "growth") ? "growth" : "free");
  if (!plan || plan.workspace.customReactionsPerContent !== 4 || !plan.workspace.customFeedbackText) {
    throw new PlusV2FeedbackError("V2_FEEDBACK_UNAVAILABLE", "برای استفاده از واکنش‌های اختصاصی باید پلن رشد یا اوج فعال باشد.", 403);
  }
}

async function assertPublishedTarget(db: DB, type: PlusV2FeedbackTarget, targetId: string, workspaceId: string) {
  const target = await fetchTarget(db, type, targetId);
  if (!target || target.status !== ReviewStatus.published || target.ownerWorkspaceId !== workspaceId) {
    throw new PlusV2FeedbackError("TARGET_UNAVAILABLE", "این محتوا منتشر نشده یا به فضای کاری مربوط نیست.", 404);
  }
  return target;
}

async function assertManager(userId: string, workspaceId: string, db: DB = prisma) {
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { status: true, role: true, workspace: { select: { status: true } } },
  });
  if (!member || member.status !== "active" || member.workspace.status !== "active" || !canManageWorkspaceContent(member.role)) {
    throw new PlusV2FeedbackError("FORBIDDEN", "مدیریت بازخورد به این حساب دسترسی ندارد.", 403);
  }
}

// A queued advisory lock does not refresh a Serializable transaction's snapshot.
// Retry the complete transaction, including authorization and entitlement reads.
async function feedbackTransaction<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(run, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034") throw error;
      if (attempt >= 4) {
        throw new PlusV2FeedbackError("FEEDBACK_BUSY", "درخواست هم‌زمان دیگری در حال ثبت است؛ دوباره تلاش کن.", 503);
      }
      await new Promise((resolve) => setTimeout(resolve, 20 * 2 ** attempt + Math.random() * 20));
    }
  }
}

export async function managePlusV2Feedback(input: {
  userId: string;
  workspaceId: string;
  targetType: PlusV2FeedbackTarget;
  targetId: string;
  choices: unknown;
  textEnabled: boolean;
  active: boolean;
}) {
  if (!featureEnabled()) throw new PlusV2FeedbackError("FEATURE_DISABLED", "این بخش هنوز فعال نیست.", 409);
  await assertManager(input.userId, input.workspaceId);
  const choices = normalizeV2FeedbackChoices(input.choices);
  const resolved = await fetchTarget(prisma, input.targetType, input.targetId);
  if (!resolved) throw new PlusV2FeedbackError("TARGET_UNAVAILABLE", "محتوا پیدا نشد.", 404);
  const targetId = resolved.id;
  return feedbackTransaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-v2-feedback:${input.targetType}:${targetId}`}))`;
    await assertManager(input.userId, input.workspaceId, tx);
    await assertPublishedTarget(tx, input.targetType, targetId, input.workspaceId);
    if (input.active) await assertWorkspaceV2Feedback(tx, input.workspaceId);
    const existing = await tx.plusV2FeedbackConfig.findUnique({
      where: { targetType_targetId: { targetType: input.targetType, targetId } },
    });
    if (existing && existing.workspaceId !== input.workspaceId) {
      throw new PlusV2FeedbackError("OWNER_MISMATCH", "مالک این فرم بازخورد تغییر کرده است.", 409);
    }
    if (existing && JSON.stringify(existing.choices) !== JSON.stringify(choices)) {
      const history = await tx.plusV2FeedbackEntry.count({ where: { configId: existing.id } });
      if (history > 0) throw new PlusV2FeedbackError("CHOICES_LOCKED", "برای حفظ اعتبار پاسخ‌های قبلی، گزینه‌های این فرم پس از دریافت پاسخ قابل تغییر نیستند.", 409);
    }
    const config = await tx.plusV2FeedbackConfig.upsert({
      where: { targetType_targetId: { targetType: input.targetType, targetId } },
      create: { workspaceId: input.workspaceId, targetType: input.targetType, targetId,
        choices, active: input.active, textEnabled: input.textEnabled, createdByUserId: input.userId },
      update: { choices, active: input.active, textEnabled: input.textEnabled },
    });
    await tx.analyticsEvent.create({ data: {
      workspaceId: input.workspaceId, actorUserId: input.userId,
      eventType: "PLUS_V2_FEEDBACK_CONFIG", entityType: input.targetType, entityId: targetId,
      source: "plus_v2", metadata: { configId: config.id, active: config.active },
    } });
    return { id: config.id, active: config.active, textEnabled: config.textEnabled, choices };
  });
}

export async function getManagedPlusV2Feedback(input: {
  userId: string; workspaceId: string; targetType: PlusV2FeedbackTarget; targetId: string;
}) {
  await assertManager(input.userId, input.workspaceId);
  const target = await assertPublishedTarget(prisma, input.targetType, input.targetId, input.workspaceId);
  const targetId = target.id;
  const config = await prisma.plusV2FeedbackConfig.findUnique({
    where: { targetType_targetId: { targetType: input.targetType, targetId } },
    select: { id: true, workspaceId: true, active: true, textEnabled: true, choices: true, _count: { select: { entries: true } } },
  });
  if (config?.workspaceId !== input.workspaceId) return null;
  return { id: config.id, active: config.active, textEnabled: config.textEnabled,
    choices: config.choices, responseCount: config._count.entries };
}

export async function getPublicPlusV2Feedback(targetType: PlusV2FeedbackTarget, targetId: string) {
  if (!featureEnabled()) return null;
  const target = await fetchTarget(prisma, targetType, targetId);
  if (!target) return null;
  const config = await prisma.plusV2FeedbackConfig.findUnique({
    where: { targetType_targetId: { targetType, targetId: target.id } },
    select: { id: true, workspaceId: true, active: true, choices: true, textEnabled: true },
  });
  if (!config?.active) return null;
  await assertPublishedTarget(prisma, targetType, targetId, config.workspaceId);
  await assertWorkspaceV2Feedback(prisma, config.workspaceId);
  return { id: config.id, choices: config.choices as string[], textEnabled: config.textEnabled };
}

export async function submitPlusV2Feedback(input: {
  userId: string; targetType: PlusV2FeedbackTarget; targetId: string;
  choiceIndex?: unknown; message?: unknown;
}) {
  if (!featureEnabled()) throw new PlusV2FeedbackError("FEATURE_DISABLED", "بازخورد اختصاصی هنوز فعال نیست.", 409);
  const target = await fetchTarget(prisma, input.targetType, input.targetId);
  if (!target) throw new PlusV2FeedbackError("TARGET_UNAVAILABLE", "محتوا پیدا نشد.", 404);
  const targetId = target.id;
  return feedbackTransaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-v2-feedback:${input.targetType}:${targetId}`}))`;
    const config = await tx.plusV2FeedbackConfig.findUnique({
      where: { targetType_targetId: { targetType: input.targetType, targetId } },
    });
    if (!config?.active) throw new PlusV2FeedbackError("FEEDBACK_NOT_ACTIVE", "این فرم بازخورد فعال نیست.", 404);
    await assertPublishedTarget(tx, input.targetType, targetId, config.workspaceId);
    await assertWorkspaceV2Feedback(tx, config.workspaceId);
    const payload = parseV2FeedbackEntry(input, config.choices as string[], config.textEnabled);
    const entry = await tx.plusV2FeedbackEntry.upsert({
      where: { configId_userId: { configId: config.id, userId: input.userId } },
      create: { configId: config.id, userId: input.userId, ...payload },
      update: payload,
      select: { id: true, createdAt: true },
    });
    return { ok: true, id: entry.id };
  });
}

export async function listPlusV2FeedbackReport(input: {
  userId: string; workspaceId: string; targetType: PlusV2FeedbackTarget; targetId: string;
}) {
  await assertManager(input.userId, input.workspaceId);
  const target = await assertPublishedTarget(prisma, input.targetType, input.targetId, input.workspaceId);
  const targetId = target.id;
  await assertWorkspaceV2Feedback(prisma, input.workspaceId);
  const config = await prisma.plusV2FeedbackConfig.findUnique({
    where: { targetType_targetId: { targetType: input.targetType, targetId } },
    select: { id: true, workspaceId: true },
  });
  if (!config || config.workspaceId !== input.workspaceId) return [];
  return prisma.plusV2FeedbackEntry.findMany({
    where: { configId: config.id },
    select: { choiceIndex: true, choiceLabel: true, message: true, createdAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 2000,
  });
}

