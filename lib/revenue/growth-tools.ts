import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { acquireTransactionAdvisoryLock } from "@/lib/db/advisory-lock";
import { ensurePersonalWorkspaceForUser, getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getEffectiveWorkspaceLimitsInTransaction } from "@/lib/revenue/quotas";
import { buildRevenuePlanCatalog } from "@/lib/revenue/revenue-center";
import { RAWAG_FREE_PLAN_KEY, RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";
import { logServerError, logServerWarning } from "@/lib/observability/safe-log";
import { isValidIntegerInput, isValidPublicHttpUrl, isValidTextInput, normalizeInputDigits } from "@/lib/validation/input-validation";
import {
  PERFORMANCE_ALERT_METRICS,
  PERFORMANCE_ALERT_OPERATORS,
  PERFORMANCE_ALERT_WINDOWS,
  isGrowthActivationBlocked,
  type PerformanceAlertMetric,
  type PerformanceAlertOperator,
} from "@/lib/revenue/growth-policy";

type ToolName = "feedback" | "alert" | "offer";
type MutableStatus = "active" | "paused";

export class GrowthToolError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "GrowthToolError";
  }
}

function text(value: unknown, max: number, multiline = false) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || !isValidTextInput(value, { max, multiline })) {
    throw new GrowthToolError("INVALID_INPUT", "یکی از فیلدهای متنی از محدودیت طول یا قالب مجاز خارج است.", 400);
  }
  return value.trim();
}

function requiredText(value: unknown, max: number, label: string, min = 3, multiline = false) {
  const result = text(value, max, multiline);
  if (!isValidTextInput(result, { min, max, multiline })) {
    throw new GrowthToolError("INVALID_INPUT", label + " باید بین " + min + " تا " + max + " نویسه باشد.", 400);
  }
  return result;
}

function mutableStatus(value: unknown): MutableStatus {
  if (value === "active" || value === "paused") return value;
  throw new GrowthToolError("INVALID_STATUS", "وضعیت ابزار رشد معتبر نیست.", 400);
}

function boundedInteger(value: unknown, min: number, max: number, label: string) {
  if (!isValidIntegerInput(value, { min, max })) {
    throw new GrowthToolError("INVALID_NUMBER", label + " باید عدد صحیح بین " + min + " و " + max + " باشد.", 400);
  }
  return Number(normalizeInputDigits(value));
}

function performanceAlertWindow(value: unknown) {
  const parsed = boundedInteger(value, 1, 30, "بازه هشدار");
  if (!(PERFORMANCE_ALERT_WINDOWS as readonly number[]).includes(parsed)) {
    throw new GrowthToolError("INVALID_WINDOW", "بازه هشدار باید ۱، ۷ یا ۳۰ روز باشد.", 400);
  }
  return parsed;
}

function safeHttpUrl(value: unknown) {
  const raw = text(value, 1000);
  if (!raw) return null;
  if (!isValidPublicHttpUrl(raw)) {
    throw new GrowthToolError("INVALID_URL", "لینک پیشنهاد ویژه باید یک آدرس عمومی معتبر با http یا https باشد.", 400);
  }
  return new URL(raw).toString();
}

function parseDate(value: unknown, fallback?: Date) {
  const raw = text(value, 80);
  if (!raw) {
    if (fallback) return fallback;
    throw new GrowthToolError("INVALID_DATE", "زمان پیشنهاد ویژه الزامی است.", 400);
  }
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) throw new GrowthToolError("INVALID_DATE", "زمان پیشنهاد ویژه معتبر نیست.", 400);
  return date;
}

function isGrowthSchemaUnavailable(error: unknown) {
  const code = error && typeof error === "object" && "code" in error
    ? String((error as { code?: unknown }).code ?? "")
    : "";
  return code === "P2021" || code === "P2022";
}

async function resolveManagedProduct(
  userId: string,
  slug: string,
  requestedWorkspaceId?: string | null,
) {
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { id: true, slug: true, title: true, creatorId: true, ownerWorkspaceId: true, status: true },
  });
  if (!product) throw new GrowthToolError("NOT_FOUND", "محصول پیدا نشد.", 404);

  let workspaceId: string;
  if (product.ownerWorkspaceId) {
    workspaceId = product.ownerWorkspaceId;
  } else {
    if (product.creatorId !== userId) {
      throw new GrowthToolError("FORBIDDEN", "اجازه مدیریت این محصول را نداری.", 403);
    }
    const personalWorkspace = await ensurePersonalWorkspaceForUser(userId);
    workspaceId = personalWorkspace.id;
  }

  if (requestedWorkspaceId && requestedWorkspaceId !== workspaceId) {
    throw new GrowthToolError(
      "WORKSPACE_MISMATCH",
      "این محصول به هویت انتخاب‌شده تعلق ندارد.",
      409,
    );
  }

  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (
    !membership ||
    membership.status !== "active" ||
    membership.workspace.status !== "active" ||
    !canManageWorkspaceContent(membership.role)
  ) {
    throw new GrowthToolError(
      "ROLE_FORBIDDEN",
      "مدیریت این بخش در اختیار مالک یا مدیر محتوای مجاز این هویت است.",
      403,
    );
  }

  return { product, workspaceId, role: membership.role };
}

async function audit(tx: Prisma.TransactionClient, input: {
  workspaceId: string;
  actorUserId: string;
  productId: string;
  productSlug: string;
  tool: ToolName;
  action: string;
  toolId: string;
  status?: string;
}) {
  await tx.analyticsEvent.create({
    data: {
      workspaceId: input.workspaceId,
      actorUserId: input.actorUserId,
      eventType: `GROWTH_${input.tool.toUpperCase()}_${input.action.toUpperCase()}`,
      entityType: "product",
      entityId: input.productId,
      entitySlug: input.productSlug,
      source: "plus_growth_tools",
      metadata: {
        tool: input.tool,
        toolId: input.toolId,
        action: input.action,
        status: input.status ?? null,
      } as Prisma.InputJsonValue,
    },
  });
}

function quotaError(message: string, limit: number, used: number) {
  return new GrowthToolError("GROWTH_TOOL_QUOTA_EXCEEDED", message, 409, { limit, used });
}

function isRetryableSerializableConflict(error: unknown) {
  return Boolean(
    error
    && typeof error === "object"
    && "code" in error
    && error.code === "P2034",
  );
}

async function runGrowthSerializableTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (!isRetryableSerializableConflict(error) || attempt === maxAttempts) {
        throw error;
      }
    }
  }

  throw new Error("Growth transaction retry loop exited unexpectedly.");
}

async function activeCountForTool(tx: Prisma.TransactionClient, input: {
  tool: ToolName;
  workspaceId: string;
  productId: string;
  excludeId?: string;
}) {
  const exclude = input.excludeId ? { id: { not: input.excludeId } } : {};
  if (input.tool === "feedback") {
    return tx.growthFeedbackForm.count({ where: { productId: input.productId, status: "active", ...exclude } });
  }
  if (input.tool === "alert") {
    return tx.performanceAlertRule.count({ where: { workspaceId: input.workspaceId, status: "active", ...exclude } });
  }
  return tx.productSpecialOffer.count({ where: { productId: input.productId, status: "active", ...exclude } });
}

function limitForTool(tool: ToolName, limits: {
  activeFeedbackFormsPerEntity: number;
  activePerformanceAlertRules: number;
  activeSpecialOffersPerProduct: number;
}) {
  if (tool === "feedback") return limits.activeFeedbackFormsPerEntity;
  if (tool === "alert") return limits.activePerformanceAlertRules;
  return limits.activeSpecialOffersPerProduct;
}

async function assertCanActivate(tx: Prisma.TransactionClient, input: {
  tool: ToolName;
  workspaceId: string;
  productId: string;
  excludeId?: string;
}) {
  const limits = await getEffectiveWorkspaceLimitsInTransaction(tx, input.workspaceId);
  const activeCount = await activeCountForTool(tx, input);
  const limit = limitForTool(input.tool, limits);
  if (isGrowthActivationBlocked({ activeCount, limit })) {
    logServerWarning("growth_tool_quota_rejected", {
      workspaceId: input.workspaceId,
      productId: input.productId,
      tool: input.tool,
      used: activeCount,
      limit,
    });
    const labels: Record<ToolName, string> = {
      feedback: "فرم بازخورد فعال",
      alert: "هشدار عملکرد فعال",
      offer: "پیشنهاد ویژه فعال",
    };
    throw quotaError(`سقف ${labels[input.tool]} در پلن فعلی تکمیل شده است.`, limit, activeCount);
  }
}

export type GrowthGateReason = "available" | "plan" | "quota" | "schema";

export type GrowthToolGate = {
  reason: GrowthGateReason;
  canCreateActive: boolean;
  message: string;
  used: number | null;
  limit: number;
};

function buildGrowthToolGate(input: {
  tool: ToolName;
  schemaReady: boolean;
  used: number | null;
  limit: number;
}): GrowthToolGate {
  if (!input.schemaReady || input.used === null) {
    return {
      reason: "schema",
      canCreateActive: false,
      message: "اطلاعات این ابزار فعلاً در دسترس نیست. دوباره تلاش کن.",
      used: null,
      limit: input.limit,
    };
  }
  if ((input.tool === "feedback" || input.tool === "alert") && input.limit <= 0) {
    return {
      reason: "plan",
      canCreateActive: false,
      message: "این امکان با رواج پلاس فعال می‌شود.",
      used: input.used,
      limit: input.limit,
    };
  }
  if (input.used >= input.limit) {
    return {
      reason: "quota",
      canCreateActive: false,
      message: `${input.used.toLocaleString("fa-IR")} از ${input.limit.toLocaleString("fa-IR")} ظرفیت فعال استفاده شده است. موارد موجود را مدیریت کن.`,
      used: input.used,
      limit: input.limit,
    };
  }
  return {
    reason: "available",
    canCreateActive: true,
    message: "آماده استفاده",
    used: input.used,
    limit: input.limit,
  };
}

export type GrowthToolsManagerView = {
  schemaReady: boolean;
  workspaceId: string;
  product: { id: string; slug: string; title: string };
  plan: { key: string; name: string };
  purchase: { saleAllowed: boolean; monthlyPrice: number | null; currency: string };
  limits: { feedbackForms: number; performanceAlerts: number; specialOffers: number };
  usage: { feedbackForms: number | null; performanceAlerts: number | null; specialOffers: number | null };
  gates: { feedback: GrowthToolGate; alert: GrowthToolGate; offer: GrowthToolGate };
  unreadFeedbackCount: number;
  feedbackForms: Array<{ id: string; title: string; prompt: string; status: string; allowAnonymous: boolean; responseCount: number; createdAt: string }>;
  feedbackResponses: Array<{ id: string; formId: string; formTitle: string; rating: number | null; message: string | null; seenAt: string | null; createdAt: string }>;
  alerts: Array<{ id: string; metric: string; operator: string; threshold: number; windowDays: number; cooldownHours: number; status: string; lastValue: number | null; lastEvaluatedAt: string | null; lastTriggeredAt: string | null }>;
  offers: Array<{ id: string; title: string; description: string | null; ctaLabel: string | null; ctaUrl: string | null; startsAt: string; endsAt: string; status: string }>;
};

export async function getGrowthToolsForManager(
  userId: string,
  slug: string,
  requestedWorkspaceId?: string | null,
): Promise<GrowthToolsManagerView> {
  const { product, workspaceId } = await resolveManagedProduct(userId, slug, requestedWorkspaceId);
  const entitlement = await getWorkspaceEntitlementState(workspaceId);

  let purchase = { saleAllowed: false, monthlyPrice: null as number | null, currency: "IRT" };
  try {
    const plans = await prisma.plan.findMany({
      where: { key: { in: [RAWAG_FREE_PLAN_KEY, RAWAG_PLUS_PLAN_KEY] } },
      select: {
        id: true,
        key: true,
        name: true,
        description: true,
        monthlyPrice: true,
        currency: true,
        active: true,
        entitlements: true,
      },
    });
    const plus = buildRevenuePlanCatalog(plans).find((plan) => plan.key === RAWAG_PLUS_PLAN_KEY);
    if (plus) {
      purchase = {
        saleAllowed: plus.saleAllowed,
        monthlyPrice: plus.monthlyPrice,
        currency: plus.currency,
      };
    }
  } catch (error) {
    logServerError("growth_purchase_readiness_failed", error, { workspaceId });
  }

  const base = {
    workspaceId,
    product: { id: product.id, slug: product.slug, title: product.title },
    plan: { key: entitlement.plan.key, name: entitlement.plan.name },
    purchase,
    limits: {
      feedbackForms: entitlement.limits.activeFeedbackFormsPerEntity,
      performanceAlerts: entitlement.limits.activePerformanceAlertRules,
      specialOffers: entitlement.limits.activeSpecialOffersPerProduct,
    },
  };

  try {
    const [feedbackForms, feedbackResponses, alerts, offers, feedbackActive, alertsActive, offersActive, unreadFeedbackCount] = await Promise.all([
      prisma.growthFeedbackForm.findMany({
        where: { productId: product.id, status: { not: "archived" } },
        include: { _count: { select: { responses: true } } },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        take: 20,
      }),
      prisma.growthFeedbackResponse.findMany({
        where: { form: { productId: product.id } },
        include: { form: { select: { title: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.performanceAlertRule.findMany({
        where: { productId: product.id, status: { not: "archived" } },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        take: 30,
      }),
      prisma.productSpecialOffer.findMany({
        where: { productId: product.id, status: { not: "archived" } },
        orderBy: [{ status: "asc" }, { endsAt: "desc" }],
        take: 30,
      }),
      prisma.growthFeedbackForm.count({ where: { productId: product.id, status: "active" } }),
      prisma.performanceAlertRule.count({ where: { workspaceId, status: "active" } }),
      prisma.productSpecialOffer.count({ where: { productId: product.id, status: "active" } }),
      prisma.growthFeedbackResponse.count({
        where: { seenAt: null, form: { productId: product.id, workspaceId } },
      }),
    ]);
    return {
      schemaReady: true,
      ...base,
      usage: { feedbackForms: feedbackActive, performanceAlerts: alertsActive, specialOffers: offersActive },
      gates: {
        feedback: buildGrowthToolGate({ tool: "feedback", schemaReady: true, used: feedbackActive, limit: base.limits.feedbackForms }),
        alert: buildGrowthToolGate({ tool: "alert", schemaReady: true, used: alertsActive, limit: base.limits.performanceAlerts }),
        offer: buildGrowthToolGate({ tool: "offer", schemaReady: true, used: offersActive, limit: base.limits.specialOffers }),
      },
      unreadFeedbackCount,
      feedbackForms: feedbackForms.map((form) => ({
        id: form.id, title: form.title, prompt: form.prompt, status: form.status,
        allowAnonymous: form.allowAnonymous, responseCount: form._count.responses, createdAt: form.createdAt.toISOString(),
      })),
      feedbackResponses: feedbackResponses.map((response) => ({
        id: response.id, formId: response.formId, formTitle: response.form.title,
        rating: response.rating, message: response.message,
        seenAt: response.seenAt?.toISOString() ?? null,
        createdAt: response.createdAt.toISOString(),
      })),
      alerts: alerts.map((rule) => ({
        id: rule.id, metric: rule.metric, operator: rule.operator, threshold: rule.threshold,
        windowDays: rule.windowDays, cooldownHours: rule.cooldownHours, status: rule.status,
        lastValue: rule.lastValue, lastEvaluatedAt: rule.lastEvaluatedAt?.toISOString() ?? null,
        lastTriggeredAt: rule.lastTriggeredAt?.toISOString() ?? null,
      })),
      offers: offers.map((offer) => ({
        id: offer.id, title: offer.title, description: offer.description, ctaLabel: offer.ctaLabel,
        ctaUrl: offer.ctaUrl, startsAt: offer.startsAt.toISOString(), endsAt: offer.endsAt.toISOString(), status: offer.status,
      })),
    };
  } catch (error) {
    if (!isGrowthSchemaUnavailable(error)) throw error;
    return {
      schemaReady: false,
      ...base,
      usage: { feedbackForms: null, performanceAlerts: null, specialOffers: null },
      gates: {
        feedback: buildGrowthToolGate({ tool: "feedback", schemaReady: false, used: null, limit: base.limits.feedbackForms }),
        alert: buildGrowthToolGate({ tool: "alert", schemaReady: false, used: null, limit: base.limits.performanceAlerts }),
        offer: buildGrowthToolGate({ tool: "offer", schemaReady: false, used: null, limit: base.limits.specialOffers }),
      },
      unreadFeedbackCount: 0,
      feedbackForms: [], feedbackResponses: [], alerts: [], offers: [],
    };
  }
}

export async function markGrowthFeedbackSeenForManager(
  userId: string,
  slug: string,
  requestedWorkspaceId?: string | null,
) {
  const { product, workspaceId } = await resolveManagedProduct(userId, slug, requestedWorkspaceId);
  try {
    const result = await prisma.growthFeedbackResponse.updateMany({
      where: {
        seenAt: null,
        form: { productId: product.id, workspaceId },
      },
      data: { seenAt: new Date() },
    });
    return { updated: result.count };
  } catch (error) {
    if (isGrowthSchemaUnavailable(error)) {
      throw new GrowthToolError(
        "GROWTH_SCHEMA_NOT_READY",
        "وضعیت بازخوردها هنوز روی این محیط آماده نیست.",
        503,
      );
    }
    throw error;
  }
}

export async function createGrowthTool(input: { userId: string; slug: string; tool: ToolName; body: Record<string, unknown>; requestedWorkspaceId?: string | null }) {
  const { product, workspaceId } = await resolveManagedProduct(input.userId, input.slug, input.requestedWorkspaceId);
  try {
    return await runGrowthSerializableTransaction(async (tx) => {
      await acquireTransactionAdvisoryLock(tx, `rawag-growth:${workspaceId}:${input.tool}:${product.id}`);
      if (input.tool === "feedback") {
        const status = input.body.status === undefined ? "active" : mutableStatus(input.body.status);
        const allowAnonymous = input.body.allowAnonymous === undefined ? true : input.body.allowAnonymous;
        if (typeof allowAnonymous !== "boolean") throw new GrowthToolError("INVALID_INPUT", "تنظیم ناشناس‌بودن بازخورد معتبر نیست.", 400);
        if (status === "active") await assertCanActivate(tx, { tool: "feedback", workspaceId, productId: product.id });
        const created = await tx.growthFeedbackForm.create({
          data: {
            workspaceId, productId: product.id,
            title: requiredText(input.body.title, 120, "عنوان فرم"),
            prompt: requiredText(input.body.prompt, 1000, "متن درخواست بازخورد", 3, true),
            status, allowAnonymous, createdByUserId: input.userId,
          },
        });
        await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: "feedback", action: "created", toolId: created.id, status: created.status });
        return { tool: input.tool, id: created.id, status: created.status };
      }
      if (input.tool === "alert") {
        const metric = text(input.body.metric, 40) as PerformanceAlertMetric;
        const operator = text(input.body.operator, 10) as PerformanceAlertOperator;
        if (!(PERFORMANCE_ALERT_METRICS as readonly string[]).includes(metric)) throw new GrowthToolError("INVALID_METRIC", "شاخص هشدار معتبر نیست.", 400);
        if (!(PERFORMANCE_ALERT_OPERATORS as readonly string[]).includes(operator)) throw new GrowthToolError("INVALID_OPERATOR", "شرط هشدار معتبر نیست.", 400);
        const threshold = boundedInteger(input.body.threshold, 0, Number.MAX_SAFE_INTEGER, "آستانه هشدار");
        const status = input.body.status === undefined ? "active" : mutableStatus(input.body.status);
        if (status === "active") await assertCanActivate(tx, { tool: "alert", workspaceId, productId: product.id });
        const created = await tx.performanceAlertRule.create({
          data: {
            workspaceId, productId: product.id, metric, operator, threshold,
            windowDays: performanceAlertWindow(input.body.windowDays ?? 7),
            cooldownHours: boundedInteger(input.body.cooldownHours ?? 24, 1, 168, "فاصله هشدار"),
            status, createdByUserId: input.userId,
          },
        });
        await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: "alert", action: "created", toolId: created.id, status: created.status });
        return { tool: input.tool, id: created.id, status: created.status };
      }
      const status = input.body.status === undefined ? "active" : mutableStatus(input.body.status);
      const startsAt = parseDate(input.body.startsAt, new Date());
      const endsAt = parseDate(input.body.endsAt);
      if (endsAt.getTime() <= startsAt.getTime()) throw new GrowthToolError("INVALID_OFFER_RANGE", "پایان پیشنهاد باید بعد از شروع آن باشد.", 400);
      if (status === "active") await assertCanActivate(tx, { tool: "offer", workspaceId, productId: product.id });
      const created = await tx.productSpecialOffer.create({
        data: {
          workspaceId, productId: product.id, title: requiredText(input.body.title, 140, "عنوان پیشنهاد"),
          description: text(input.body.description, 1000, true) || null, ctaLabel: text(input.body.ctaLabel, 80) || null,
          ctaUrl: safeHttpUrl(input.body.ctaUrl), startsAt, endsAt, status, createdByUserId: input.userId,
        },
      });
      await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: "offer", action: "created", toolId: created.id, status: created.status });
      return { tool: input.tool, id: created.id, status: created.status };
    });
  } catch (error) {
    if (isGrowthSchemaUnavailable(error)) throw new GrowthToolError("GROWTH_SCHEMA_NOT_READY", "زیرساخت ابزارهای رشد هنوز روی این محیط migrate نشده است.", 503);
    throw error;
  }
}

export async function updateGrowthTool(input: { userId: string; slug: string; tool: ToolName; id: string; body: Record<string, unknown>; requestedWorkspaceId?: string | null }) {
  const { product, workspaceId } = await resolveManagedProduct(input.userId, input.slug, input.requestedWorkspaceId);
  try {
    return await runGrowthSerializableTransaction(async (tx) => {
      await acquireTransactionAdvisoryLock(tx, `rawag-growth:${workspaceId}:${input.tool}:${product.id}`);
      if (input.tool === "feedback") {
        const current = await tx.growthFeedbackForm.findFirst({ where: { id: input.id, productId: product.id, workspaceId, status: { not: "archived" } } });
        if (!current) throw new GrowthToolError("NOT_FOUND", "فرم پیدا نشد.", 404);
        const status = input.body.status === undefined ? current.status : mutableStatus(input.body.status);
        if (status === "active" && current.status !== "active") await assertCanActivate(tx, { tool: "feedback", workspaceId, productId: product.id, excludeId: current.id });
        if (input.body.allowAnonymous !== undefined && typeof input.body.allowAnonymous !== "boolean") throw new GrowthToolError("INVALID_INPUT", "تنظیم ناشناس‌بودن بازخورد معتبر نیست.", 400);
        const updated = await tx.growthFeedbackForm.update({
          where: { id: current.id },
          data: {
            title: input.body.title === undefined ? undefined : requiredText(input.body.title, 120, "عنوان فرم"),
            prompt: input.body.prompt === undefined ? undefined : requiredText(input.body.prompt, 1000, "متن درخواست بازخورد", 3, true),
            allowAnonymous: input.body.allowAnonymous === undefined ? undefined : input.body.allowAnonymous,
            status,
          },
        });
        await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: "feedback", action: "updated", toolId: updated.id, status: updated.status });
        return { tool: input.tool, id: updated.id, status: updated.status };
      }
      if (input.tool === "alert") {
        const current = await tx.performanceAlertRule.findFirst({ where: { id: input.id, productId: product.id, workspaceId, status: { not: "archived" } } });
        if (!current) throw new GrowthToolError("NOT_FOUND", "هشدار پیدا نشد.", 404);
        const status = input.body.status === undefined ? current.status : mutableStatus(input.body.status);
        if (status === "active" && current.status !== "active") await assertCanActivate(tx, { tool: "alert", workspaceId, productId: product.id, excludeId: current.id });
        const metric = input.body.metric === undefined ? current.metric : text(input.body.metric, 40);
        const operator = input.body.operator === undefined ? current.operator : text(input.body.operator, 10);
        if (!(PERFORMANCE_ALERT_METRICS as readonly string[]).includes(metric)) throw new GrowthToolError("INVALID_METRIC", "شاخص هشدار معتبر نیست.", 400);
        if (!(PERFORMANCE_ALERT_OPERATORS as readonly string[]).includes(operator)) throw new GrowthToolError("INVALID_OPERATOR", "شرط هشدار معتبر نیست.", 400);
        const threshold = input.body.threshold === undefined
          ? current.threshold
          : boundedInteger(input.body.threshold, 0, Number.MAX_SAFE_INTEGER, "آستانه هشدار");
        const updated = await tx.performanceAlertRule.update({
          where: { id: current.id },
          data: {
            metric, operator, threshold,
            windowDays: input.body.windowDays === undefined ? current.windowDays : performanceAlertWindow(input.body.windowDays),
            cooldownHours: input.body.cooldownHours === undefined ? current.cooldownHours : boundedInteger(input.body.cooldownHours, 1, 168, "فاصله هشدار"),
            status,
          },
        });
        await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: "alert", action: "updated", toolId: updated.id, status: updated.status });
        return { tool: input.tool, id: updated.id, status: updated.status };
      }
      const current = await tx.productSpecialOffer.findFirst({ where: { id: input.id, productId: product.id, workspaceId, status: { not: "archived" } } });
      if (!current) throw new GrowthToolError("NOT_FOUND", "پیشنهاد ویژه پیدا نشد.", 404);
      const status = input.body.status === undefined ? current.status : mutableStatus(input.body.status);
      if (status === "active" && current.status !== "active") await assertCanActivate(tx, { tool: "offer", workspaceId, productId: product.id, excludeId: current.id });
      const startsAt = input.body.startsAt === undefined ? current.startsAt : parseDate(input.body.startsAt);
      const endsAt = input.body.endsAt === undefined ? current.endsAt : parseDate(input.body.endsAt);
      if (endsAt.getTime() <= startsAt.getTime()) throw new GrowthToolError("INVALID_OFFER_RANGE", "پایان پیشنهاد باید بعد از شروع آن باشد.", 400);
      const updated = await tx.productSpecialOffer.update({
        where: { id: current.id },
        data: {
          title: input.body.title === undefined ? undefined : requiredText(input.body.title, 140, "عنوان پیشنهاد"),
          description: input.body.description === undefined ? undefined : text(input.body.description, 1000, true) || null,
          ctaLabel: input.body.ctaLabel === undefined ? undefined : text(input.body.ctaLabel, 80) || null,
          ctaUrl: input.body.ctaUrl === undefined ? undefined : safeHttpUrl(input.body.ctaUrl),
          startsAt, endsAt, status,
        },
      });
      await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: "offer", action: "updated", toolId: updated.id, status: updated.status });
      return { tool: input.tool, id: updated.id, status: updated.status };
    });
  } catch (error) {
    if (isGrowthSchemaUnavailable(error)) throw new GrowthToolError("GROWTH_SCHEMA_NOT_READY", "زیرساخت ابزارهای رشد هنوز روی این محیط migrate نشده است.", 503);
    throw error;
  }
}

export async function archiveGrowthTool(input: { userId: string; slug: string; tool: ToolName; id: string; requestedWorkspaceId?: string | null }) {
  const { product, workspaceId } = await resolveManagedProduct(input.userId, input.slug, input.requestedWorkspaceId);
  try {
    return await runGrowthSerializableTransaction(async (tx) => {
      await acquireTransactionAdvisoryLock(tx, `rawag-growth:${workspaceId}:${input.tool}:${product.id}`);
      const where = { id: input.id, productId: product.id, workspaceId };
      const result = input.tool === "feedback"
        ? await tx.growthFeedbackForm.updateMany({ where, data: { status: "archived" } })
        : input.tool === "alert"
          ? await tx.performanceAlertRule.updateMany({ where, data: { status: "archived" } })
          : await tx.productSpecialOffer.updateMany({ where, data: { status: "archived" } });
      if (!result.count) throw new GrowthToolError("NOT_FOUND", "ابزار رشد پیدا نشد.", 404);
      await audit(tx, { workspaceId, actorUserId: input.userId, productId: product.id, productSlug: product.slug, tool: input.tool, action: "archived", toolId: input.id, status: "archived" });
      return { tool: input.tool, id: input.id, status: "archived" };
    });
  } catch (error) {
    if (isGrowthSchemaUnavailable(error)) throw new GrowthToolError("GROWTH_SCHEMA_NOT_READY", "زیرساخت ابزارهای رشد هنوز روی این محیط migrate نشده است.", 503);
    throw error;
  }
}

export async function getPublicProductGrowthTools(slug: string, now = new Date()) {
  try {
    const [offers, feedbackForm] = await Promise.all([
      prisma.productSpecialOffer.findMany({
        where: { product: { slug, status: ReviewStatus.published }, status: "active", startsAt: { lte: now }, endsAt: { gt: now } },
        select: { id: true, title: true, description: true, ctaLabel: true, ctaUrl: true, endsAt: true },
        orderBy: [{ endsAt: "asc" }, { createdAt: "asc" }],
        take: 5,
      }),
      prisma.growthFeedbackForm.findFirst({
        where: { product: { slug, status: ReviewStatus.published }, status: "active" },
        select: { id: true, title: true, prompt: true, allowAnonymous: true },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      }),
    ]);
    return { schemaReady: true, offers: offers.map((offer) => ({ ...offer, endsAt: offer.endsAt.toISOString() })), feedbackForm };
  } catch (error) {
    if (!isGrowthSchemaUnavailable(error)) throw error;
    return { schemaReady: false, offers: [], feedbackForm: null };
  }
}

export async function submitProductFeedback(input: { slug: string; formId: string; userId: string | null; rating?: unknown; message?: unknown }) {
  const ratingRaw = input.rating === undefined || input.rating === null || input.rating === "" ? null : Number(input.rating);
  const rating = ratingRaw === null ? null : Number.isInteger(ratingRaw) && ratingRaw >= 1 && ratingRaw <= 5 ? ratingRaw : NaN;
  if (Number.isNaN(rating)) throw new GrowthToolError("INVALID_RATING", "امتیاز باید بین ۱ تا ۵ باشد.", 400);
  const message = text(input.message, 2000, true) || null;
  if (rating === null && !message) throw new GrowthToolError("EMPTY_FEEDBACK", "یک امتیاز یا متن بازخورد وارد کن.", 400);
  try {
    const form = await prisma.growthFeedbackForm.findFirst({
      where: { id: input.formId, status: "active", product: { slug: input.slug, status: ReviewStatus.published } },
      select: { id: true, workspaceId: true, allowAnonymous: true, product: { select: { id: true, slug: true } } },
    });
    if (!form) throw new GrowthToolError("NOT_FOUND", "فرم بازخورد فعال پیدا نشد.", 404);
    if (!form.allowAnonymous && !input.userId) throw new GrowthToolError("AUTH_REQUIRED", "برای ارسال این بازخورد باید وارد حساب شوی.", 401);
    return await prisma.$transaction(async (tx) => {
      const response = await tx.growthFeedbackResponse.create({ data: { formId: form.id, userId: input.userId, rating, message } });
      await tx.analyticsEvent.create({
        data: {
          workspaceId: form.workspaceId, actorUserId: input.userId, eventType: "GROWTH_FEEDBACK_SUBMITTED",
          entityType: "product", entityId: form.product.id, entitySlug: form.product.slug, source: "public_product",
          metadata: { feedbackFormId: form.id, responseId: response.id, hasMessage: Boolean(message), rating } as Prisma.InputJsonValue,
        },
      });
      return { id: response.id };
    });
  } catch (error) {
    if (isGrowthSchemaUnavailable(error)) throw new GrowthToolError("GROWTH_SCHEMA_NOT_READY", "فرم بازخورد هنوز روی این محیط آماده نیست.", 503);
    throw error;
  }
}

export function isGrowthToolName(value: string): value is ToolName {
  return value === "feedback" || value === "alert" || value === "offer";
}
