import { PaymentPurpose, PaymentStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { getRawagRevenueConfig, RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";
import { isGiftReviewStatus, normalizePlusMonthlyPrice } from "@/lib/revenue/operations";

export const dynamic = "force-dynamic";

async function requirePlusAdmin() {
  const session = await getAdminSession();
  if (!session || !hasPermission(session, "settings.manage")) return null;
  return session;
}

function auditContext(request: Request, session: NonNullable<Awaited<ReturnType<typeof requirePlusAdmin>>>) {
  return {
    actorAdminId: session.adminId,
    actorEmail: session.email,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

function clean(value: unknown, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

export async function GET() {
  const session = await requirePlusAdmin();
  if (!session) return NextResponse.json({ ok: false, message: "دسترسی مدیریت رواج پلاس را نداری." }, { status: 403 });

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  const config = getRawagRevenueConfig();

  const [
    plusPlan,
    activePaid,
    activeGift,
    upcoming,
    successPayments,
    successPaymentCount,
    failedPaymentCount,
    reviewGrants,
    recentSubscriptionPayments,
  ] = await Promise.all([
    prisma.plan.findUnique({ where: { key: RAWAG_PLUS_PLAN_KEY } }),
    prisma.subscription.count({
      where: {
        accessSource: "paid",
        plan: { key: RAWAG_PLUS_PLAN_KEY },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
      },
    }),
    prisma.subscription.count({
      where: {
        accessSource: "gift",
        plan: { key: RAWAG_PLUS_PLAN_KEY },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
      },
    }),
    prisma.subscription.count({
      where: {
        plan: { key: RAWAG_PLUS_PLAN_KEY },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { gt: now },
      },
    }),
    prisma.payment.aggregate({
      where: {
        purpose: PaymentPurpose.subscription_payment,
        status: PaymentStatus.success,
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { amount: true },
    }),
    prisma.payment.count({
      where: {
        purpose: PaymentPurpose.subscription_payment,
        status: PaymentStatus.success,
        createdAt: { gte: thirtyDaysAgo },
      },
    }),
    prisma.payment.count({
      where: {
        purpose: PaymentPurpose.subscription_payment,
        status: PaymentStatus.failed,
        createdAt: { gte: thirtyDaysAgo },
      },
    }),
    prisma.plusGiftGrant.findMany({
      where: { status: { in: ["needs_review", "merged_duplicate"] } },
      include: {
        canonicalUser: { select: { id: true, name: true, email: true, phone: true } },
        workspace: { select: { id: true, displayName: true, slug: true } },
        subscription: { select: { id: true, status: true, currentPeriodStart: true, currentPeriodEnd: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.subscriptionPayment.findMany({
      include: {
        subscription: {
          select: {
            id: true,
            accessSource: true,
            workspace: { select: { displayName: true, slug: true } },
            plan: { select: { key: true, name: true } },
          },
        },
        payment: {
          select: {
            orderCode: true,
            amount: true,
            status: true,
            gatewayRef: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    config: {
      salesEnabled: config.plusSalesEnabled,
      gift: {
        enabled: config.giftCampaign.enabled,
        valid: config.giftCampaign.valid,
        key: config.giftCampaign.key,
        startsAt: config.giftCampaign.startsAt?.toISOString() ?? null,
        endsAt: config.giftCampaign.endsAt?.toISOString() ?? null,
        giftDays: config.giftCampaign.giftDays,
      },
    },
    plan: plusPlan ? {
      id: plusPlan.id,
      key: plusPlan.key,
      name: plusPlan.name,
      monthlyPrice: plusPlan.monthlyPrice,
      yearlyPrice: plusPlan.yearlyPrice,
      active: plusPlan.active,
      currency: plusPlan.currency,
    } : null,
    metrics: {
      activePaid,
      activeGift,
      upcoming,
      successPaymentCount30d: successPaymentCount,
      successRevenue30d: successPayments._sum.amount ?? 0,
      failedPaymentCount30d: failedPaymentCount,
      unresolvedGiftReviews: reviewGrants.filter((grant) => isGiftReviewStatus(grant.status)).length,
    },
    reviewGrants: reviewGrants.map((grant) => ({
      id: grant.id,
      campaignKey: grant.campaignKey,
      status: grant.status,
      adminReason: grant.adminReason,
      eligibleAt: grant.eligibleAt.toISOString(),
      startsAt: grant.startsAt.toISOString(),
      endsAt: grant.endsAt.toISOString(),
      updatedAt: grant.updatedAt.toISOString(),
      user: grant.canonicalUser,
      workspace: grant.workspace,
      subscription: grant.subscription ? {
        ...grant.subscription,
        currentPeriodStart: grant.subscription.currentPeriodStart.toISOString(),
        currentPeriodEnd: grant.subscription.currentPeriodEnd.toISOString(),
      } : null,
    })),
    recentSubscriptionPayments: recentSubscriptionPayments.map((row) => ({
      id: row.id,
      periodStart: row.periodStart.toISOString(),
      periodEnd: row.periodEnd.toISOString(),
      workspace: row.subscription.workspace,
      accessSource: row.subscription.accessSource,
      plan: row.subscription.plan,
      payment: {
        ...row.payment,
        createdAt: row.payment.createdAt.toISOString(),
      },
    })),
  });
}

export async function PATCH(request: Request) {
  const session = await requirePlusAdmin();
  if (!session) return NextResponse.json({ ok: false, message: "دسترسی مدیریت رواج پلاس را نداری." }, { status: 403 });

  const limited = await consumeRateLimit({
    namespace: "admin-rawag-plus",
    identifier: session.adminId,
    limit: 40,
    windowSeconds: 10 * 60,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const action = clean(body.action, 60);

  if (action === "update_plan") {
    const monthlyPrice = normalizePlusMonthlyPrice(body.monthlyPrice);
    if (monthlyPrice === null) {
      return NextResponse.json({ ok: false, message: "قیمت ماهانه معتبر نیست." }, { status: 400 });
    }
    const active = body.active === true;
    const context = auditContext(request, session);
    const after = await prisma.$transaction(async (tx) => {
      const before = await tx.plan.findUnique({ where: { key: RAWAG_PLUS_PLAN_KEY } });
      if (!before) throw new Error("RAWAG_PLUS_PLAN_NOT_FOUND");
      const updated = await tx.plan.update({
        where: { key: RAWAG_PLUS_PLAN_KEY },
        data: { monthlyPrice, active },
      });
      await appendAdminAudit(tx, context, {
        actionType: "rawag_plus_plan_update",
        targetEntity: "plans",
        targetId: updated.id,
        before: {
          monthlyPrice: before.monthlyPrice,
          active: before.active,
        },
        after: {
          monthlyPrice: updated.monthlyPrice,
          active: updated.active,
        },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }).catch((error) => {
      if (error instanceof Error && error.message === "RAWAG_PLUS_PLAN_NOT_FOUND") return null;
      throw error;
    });
    if (!after) return NextResponse.json({ ok: false, message: "پلن رواج پلاس پیدا نشد." }, { status: 404 });
    return NextResponse.json({ ok: true, plan: after });
  }

  if (action === "acknowledge_gift_review") {
    const id = clean(body.id, 120);
    const reason = clean(body.reason, 2000);
    if (!id || reason.length < 3) {
      return NextResponse.json({ ok: false, message: "شناسه و توضیح رسیدگی الزامی است." }, { status: 400 });
    }
    const context = auditContext(request, session);
    const after = await prisma.$transaction(async (tx) => {
      const before = await tx.plusGiftGrant.findUnique({ where: { id } });
      if (!before || !isGiftReviewStatus(before.status)) return null;
      const updated = await tx.plusGiftGrant.update({
        where: { id },
        data: {
          status: "reviewed",
          adminReason: reason,
        },
      });
      await appendAdminAudit(tx, context, {
        actionType: "rawag_plus_gift_review_acknowledged",
        targetEntity: "plusGiftGrants",
        targetId: id,
        before: { status: before.status, adminReason: before.adminReason },
        after: { status: updated.status, adminReason: updated.adminReason },
        reason,
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    if (!after) {
      return NextResponse.json({ ok: false, message: "پروندهٔ باز برای این هدیه پیدا نشد." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, grant: after });
  }

  return NextResponse.json({ ok: false, message: "عملیات معتبر نیست." }, { status: 400 });
}
