import { NextResponse } from "next/server";
import { Prisma, SubscriptionStatus, WorkspaceMemberRole } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { validateManualGift } from "@/lib/revenue/manual-plus-gift";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PLAN_KEYS = ["discover", "growth", "peak"] as const;
const schema = z.object({
  userId: z.string().min(1).max(128),
  workspaceId: z.string().min(1).max(128),
  planKey: z.enum(PLAN_KEYS),
  days: z.number().int().min(1).max(365),
  startAt: z.string().datetime().optional(),
  reason: z.string().trim().min(10).max(500),
  requestKey: z.string().uuid(),
}).strict();

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
async function requireAdmin() {
  const admin = await getAdminSession();
  return admin && hasPermission(admin, "settings.manage") ? admin : null;
}
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return reply({ ok: false, message: "اجازه مدیریت هدایا را نداری." }, 403);
  const [plans, grants] = await Promise.all([
    prisma.plan.findMany({
      where: { key: { in: [...PLAN_KEYS] }, active: true },
      select: { id: true, key: true, name: true, entitlements: true },
    }),
    prisma.plusGiftGrant.findMany({
      where: { source: "admin_manual" },
      include: {
        canonicalUser: { select: { name: true, username: true } },
        workspace: { select: { displayName: true, slug: true } },
        subscription: { include: { plan: { select: { key: true, name: true } } } },
      },
      orderBy: { createdAt: "desc" }, take: 25,
    }),
  ]);
  const usable = plans.filter((p) => p.entitlements && typeof p.entitlements === "object" &&
    !Array.isArray(p.entitlements) && Object.values(p.entitlements).some((value) => value === true));
  return reply({
    ok: true,
    plans: usable.map(({ id, key, name }) => ({ id, key, name })),
    recent: grants.map((grant) => ({
      id: grant.id, workspaceId: grant.workspaceId, userId: grant.canonicalUserId,
      userName: grant.canonicalUser.name || grant.canonicalUser.username || grant.canonicalUserId,
      workspaceName: grant.workspace.displayName,
      planKey: grant.subscription?.plan.key ?? null,
      planName: grant.subscription?.plan.name ?? null,
      status: grant.status, reason: grant.adminReason,
      startsAt: grant.startsAt.toISOString(), endsAt: grant.endsAt.toISOString(),
    })),
  });
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return reply({ ok: false, message: "درخواست از مبدا نامعتبر است." }, 403);
  const admin = await requireAdmin();
  if (!admin) return reply({ ok: false, message: "اجازه مدیریت هدایا را نداری." }, 403);
  const rate = await consumeRateLimit({
    namespace: "admin-manual-plus-gift", identifier: admin.adminId, limit: 12, windowSeconds: 600,
  });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return reply({ ok: false, message: "نوع درخواست معتبر نیست." }, 415);
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 2000) return reply({ ok: false, message: "حجم درخواست مجاز نیست." }, 413);
  let decoded: unknown;
  try { decoded = JSON.parse(raw.replace(/^\\uFEFF/, "") || "{}"); }
  catch { return reply({ ok: false, message: "ساختار JSON نامعتبر است." }, 400); }
  const parsed = schema.safeParse(decoded);
  if (!parsed.success) return reply({ ok: false, message: "شناسه، مدت یا دلیل هدیه معتبر نیست." }, 400);
  const input = parsed.data;
  const period = validateManualGift(input);
  if (!period.ok) return reply({ ok: false, code: period.code, message: "مدت، تاریخ شروع یا دلیل هدیه معتبر نیست." }, 400);
  const { start, end } = period;
  const campaignKey = `admin-manual:${input.requestKey}`;
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1::int AS "locked" FROM pg_advisory_xact_lock(hashtext(${`gift-request:${input.requestKey}`}))`;
      const existing = await tx.plusGiftGrant.findFirst({
        where: { campaignKey },
        include: { subscription: { select: { id: true, plan: { select: { key: true } } } } },
      });
      if (existing) {
        const info = existing.metadata && typeof existing.metadata === "object" && !Array.isArray(existing.metadata)
          ? existing.metadata as Record<string, unknown> : {};
        if (existing.canonicalUserId !== input.userId || existing.workspaceId !== input.workspaceId ||
          existing.subscription?.plan.key !== input.planKey || info.days !== input.days ||
          existing.adminReason !== input.reason) return { code: "REPLAY_CONFLICT" as const };
        return { ok: true as const, grantId: existing.id, subscriptionId: existing.subscription?.id ?? null, replay: true };
      }
      await tx.$queryRaw`SELECT 1::int AS "locked" FROM pg_advisory_xact_lock(hashtext(${`gift-workspace:${input.workspaceId}`}))`;
      const [user, workspace, membership, plan] = await Promise.all([
        tx.user.findUnique({ where: { id: input.userId }, select: {
          id: true, status: true, mergedIntoUserId: true, phoneVerifiedAt: true, emailVerifiedAt: true,
        } }),
        tx.workspace.findUnique({ where: { id: input.workspaceId }, select: { id: true, status: true, type: true } }),
        tx.workspaceMember.findFirst({
          where: { userId: input.userId, workspaceId: input.workspaceId, status: "active",
            role: { in: [WorkspaceMemberRole.owner, WorkspaceMemberRole.admin] } },
          select: { id: true },
        }),
        tx.plan.findUnique({ where: { key: input.planKey }, select: { id: true, active: true, entitlements: true } }),
      ]);
      if (!user || user.status !== "active" || user.mergedIntoUserId ||
        (!user.phoneVerifiedAt && !user.emailVerifiedAt)) return { code: "UNVERIFIED_USER" as const };
      if (!workspace || workspace.status !== "active" || !membership) return { code: "WORKSPACE_NOT_ELIGIBLE" as const };
      if (input.planKey === "discover" && workspace.type !== "personal") return { code: "PERSONAL_ONLY" as const };
      if (!plan?.active || !plan.entitlements || typeof plan.entitlements !== "object" ||
        Array.isArray(plan.entitlements) || !Object.values(plan.entitlements).some((v) => v === true)) {
        return { code: "PLAN_NOT_CONFIGURED" as const };
      }
      const overlapping = await tx.subscription.findFirst({
        where: {
          workspaceId: input.workspaceId,
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodStart: { lt: end },
          currentPeriodEnd: { gt: start },
        },
        select: { id: true },
      });
      if (overlapping) return { code: "TIMELINE_CONFLICT" as const };
      const grant = await tx.plusGiftGrant.create({
        data: {
          campaignKey, canonicalUserId: input.userId, workspaceId: input.workspaceId,
          eligibleAt: new Date(), startsAt: start, endsAt: end,
          source: "admin_manual", status: "granted", adminReason: input.reason,
          metadata: { days: input.days, planKey: input.planKey, approvedByAdminId: admin.adminId },
        },
      });
      const sub = await tx.subscription.create({
        data: {
          workspaceId: input.workspaceId, planId: plan.id,
          status: SubscriptionStatus.trialing, billingCycle: "monthly",
          currentPeriodStart: start, currentPeriodEnd: end,
          cancelAtPeriodEnd: true, accessSource: "gift", giftGrantId: grant.id,
          metadata: { manualGiftKey: input.requestKey, recipientUserId: input.userId },
        },
      });
      await appendAdminAudit(tx, {
        actorAdminId: admin.adminId, actorEmail: admin.email,
        ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
      }, {
        actionType: "rawag_plus_manual_gift_granted", targetEntity: "plus_gift_grants", targetId: grant.id,
        reason: input.reason, after: { planKey: input.planKey, userId: input.userId,
          workspaceId: input.workspaceId, startsAt: start.toISOString(), endsAt: end.toISOString(),
          subscriptionId: sub.id, durationDays: input.days },
      });
      return { ok: true as const, grantId: grant.id, subscriptionId: sub.id, replay: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15000 });
    if (!("ok" in result)) {
      const messages: Record<string, string> = {
        REPLAY_CONFLICT: "این شناسه درخواست قبلا با اطلاعات متفاوت استفاده شده است.",
        UNVERIFIED_USER: "حساب دریافت کننده فعال و احراز شده نیست.",
        WORKSPACE_NOT_ELIGIBLE: "دریافت کننده مدیر فعال این فضای کاری نیست یا فضا غیرفعال است.",
        PERSONAL_ONLY: "پلن کشف فقط برای فضای کاری شخصی قابل اعطا است.",
        PLAN_NOT_CONFIGURED: "پلن در دیتابیس فعال و آماده ارائه نیست.",
        TIMELINE_CONFLICT: "در این بازه اشتراک فعال یا هدیه دیگری برای فضای کاری وجود دارد.",
      };
      return reply({ ok: false, code: result.code, message: messages[result.code] }, 409);
    }
    return reply(result);
  } catch (error) {
    console.error("[admin manual plus gift]", error instanceof Error ? error.name : "unknown");
    return reply({ ok: false, message: "ثبت هدیه انجام نشد. وضعیت قبلی را بررسی و سپس دوباره اقدام کن." }, 503);
  }
}
