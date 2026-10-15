import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit, type AdminAuditContext } from "@/lib/admin/audit-service";
import { isPaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";
import { isPlusV2TermMonths } from "@/lib/revenue/plus-v2-billing-policy";
import { isAddonCode } from "@/lib/revenue/plus-v2-addon-policy";

export const PRICING_PERMISSION = "plus_v2.pricing.manage";
export const PRICE_MAX_IRT = 2_147_483_647;

export type PricingChange =
  | { type: "plan"; planKey: string; termMonths: number; amount: number; active: boolean; expectedVersion: number; reason: string }
  | { type: "addon"; code: string; units: number; termMonths: number; amount: number; active: boolean; expectedVersion: number; reason: string };

export class PricingAdminError extends Error {
  constructor(readonly code: string, readonly httpStatus = 400) {
    super(code);
    this.name = "PricingAdminError";
  }
}
const isInt = (x: unknown, min: number, max: number): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= min && x <= max;
export function validatePricingChange(raw: unknown): PricingChange {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new PricingAdminError("INVALID_BODY");
  const value = raw as Record<string, unknown>;
  const baseValid = isPlusV2TermMonths(value.termMonths)
    && isInt(value.amount, 1, PRICE_MAX_IRT)
    && isInt(value.expectedVersion, 0, PRICE_MAX_IRT - 1)
    && typeof value.active === "boolean"
    && typeof value.reason === "string" && value.reason.trim().length >= 8
    && value.reason.trim().length <= 500;
  if (!baseValid) throw new PricingAdminError("INVALID_PRICE_OR_REASON");
  if (value.type === "plan" && isPaidPlusV2PlanKey(value.planKey as string)) {
    return { type: "plan", planKey: value.planKey as string, termMonths: value.termMonths as number,
      amount: value.amount as number, active: value.active as boolean,
      expectedVersion: value.expectedVersion as number, reason: (value.reason as string).trim() };
  }
  if (value.type === "addon" && isAddonCode(value.code) && isInt(value.units, 1, 2048)) {
    return { type: "addon", code: value.code as string, termMonths: value.termMonths as number,
      units: value.units as number, amount: value.amount as number, active: value.active as boolean,
      expectedVersion: value.expectedVersion as number, reason: (value.reason as string).trim() };
  }
  throw new PricingAdminError("INVALID_PRICE_SCOPE");
}
const normalized = (price: {
  amount: number; active: boolean; priceVersion: number; currency: string; approvedAt: Date | null;
} | null) => price ? { amount: price.amount, active: price.active, priceVersion: price.priceVersion,
  currency: price.currency, approvedAt: price.approvedAt?.toISOString() ?? null } : null;

export async function listPricingAdminCatalog() {
  const [plans, addons, history] = await Promise.all([
    prisma.plusV2Price.findMany({ orderBy: [{ planKey: "asc" }, { termMonths: "asc" }],
      select: { planKey: true, termMonths: true, amount: true, currency: true, priceVersion: true,
        active: true, approvedAt: true, updatedAt: true } }),
    prisma.plusV2AddonPrice.findMany({ orderBy: [{ code: "asc" }, { termMonths: "asc" }, { units: "asc" }],
      take: 500, select: { code: true, units: true, termMonths: true, amount: true, currency: true,
        priceVersion: true, active: true, approvedAt: true, updatedAt: true } }),
    prisma.adminAuditLog.findMany({ where: { targetEntity: { in: ["plus_v2_prices", "plus_v2_addon_prices"] },
      actionType: "plus_v2_price_change" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50, select: { id: true, targetEntity: true, targetId: true, createdAt: true,
        actorEmail: true, reason: true, beforeValue: true, afterValue: true } }),
  ]);
  return { plans, addons, history };
}

export async function changeAdminPricing(input: PricingChange, context: AdminAuditContext) {
  const recordKey = input.type === "plan"
    ? `plan:${input.planKey}:${input.termMonths}`
    : `addon:${input.code}:${input.termMonths}:${input.units}`;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-v2-pricing:${recordKey}`}))`;
    const timestamp = new Date();
    if (input.type === "plan") {
      const where = { planKey_termMonths: { planKey: input.planKey, termMonths: input.termMonths } };
      const before = await tx.plusV2Price.findUnique({ where });
      if ((before?.priceVersion ?? 0) !== input.expectedVersion)
        throw new PricingAdminError("STALE_PRICE_VERSION", 409);
      const nextVersion = input.expectedVersion + 1;
      const after = await tx.plusV2Price.upsert({ where, create: {
        planKey: input.planKey, termMonths: input.termMonths, amount: input.amount, currency: "IRT",
        priceVersion: nextVersion, active: input.active,
        approvedAt: input.active ? timestamp : null,
        approvedByUserId: input.active ? context.actorAdminId ?? null : null,
      }, update: { amount: input.amount, active: input.active,
        priceVersion: nextVersion, approvedAt: input.active ? timestamp : null,
        approvedByUserId: input.active ? context.actorAdminId ?? null : null },
      });
      await appendAdminAudit(tx, context, { actionType: "plus_v2_price_change",
        targetEntity: "plus_v2_prices", targetId: recordKey, before: normalized(before),
        after: normalized(after), reason: input.reason });
      return { type: input.type, key: recordKey, version: after.priceVersion,
        active: after.active, amount: after.amount };
    }
    const where = { code_termMonths_units: { code: input.code, termMonths: input.termMonths, units: input.units } };
    const before = await tx.plusV2AddonPrice.findUnique({ where });
    if ((before?.priceVersion ?? 0) !== input.expectedVersion)
      throw new PricingAdminError("STALE_PRICE_VERSION", 409);
    const nextVersion = input.expectedVersion + 1;
    const after = await tx.plusV2AddonPrice.upsert({ where, create: {
      code: input.code, termMonths: input.termMonths, units: input.units, amount: input.amount, currency: "IRT",
      priceVersion: nextVersion, active: input.active,
      approvedAt: input.active ? timestamp : null, approvedByAdminId: input.active ? context.actorAdminId ?? null : null,
    }, update: { amount: input.amount, active: input.active, priceVersion: nextVersion,
      approvedAt: input.active ? timestamp : null,
      approvedByAdminId: input.active ? context.actorAdminId ?? null : null },
    });
    await appendAdminAudit(tx, context, { actionType: "plus_v2_price_change",
      targetEntity: "plus_v2_addon_prices", targetId: recordKey, before: normalized(before),
      after: normalized(after), reason: input.reason });
    return { type: input.type, key: recordKey, version: after.priceVersion, active: after.active, amount: after.amount };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15000 });
}
