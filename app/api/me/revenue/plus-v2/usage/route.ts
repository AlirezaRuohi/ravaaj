import { NextResponse } from "next/server";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { resolveRevenueWorkspaceMembership, requestedRevenueWorkspaceId, assertRevenueFinanceRole } from "@/lib/revenue/revenue-center";
import { resolvePlusV2Access } from "@/lib/revenue/plus-v2-access";
import { getWorkspaceQuotaUsage } from "@/lib/revenue/quotas";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, requestedRevenueWorkspaceId(request));
    assertRevenueFinanceRole(membership.role);
    const workspaceId = membership.workspace.id;
    const now = new Date();
    const [subscriptions, quota] = await Promise.all([
      prisma.plusV2Subscription.findMany({
        where: {
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now },
          OR: [{ ownerUserId: userId }, { workspaceId }],
        },
        select: {
          id: true, ownerUserId: true, workspaceId: true, planKey: true,
          status: true, billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true,
        },
        take: 100,
      }),
      getWorkspaceQuotaUsage(workspaceId, now),
    ]);
    const access = resolvePlusV2Access({ userId, workspaceId, subscriptions, now });
    const bytesMiB = 1024 * 1024;
    const base = {
      managingMembers: quota.managingMembers,
      storage: {
        usedBytes: quota.storageBytes.used,
        limitBytes: quota.storageBytes.limit,
        usedMiB: Number((quota.storageBytes.used / bytesMiB).toFixed(2)),
        limitMiB: Number((quota.storageBytes.limit / bytesMiB).toFixed(2)),
        overLimit: quota.storageBytes.used > quota.storageBytes.limit,
      },
      mediaMiBPerContent: access.workspaceLimits.mediaMiBPerContent,
      feedbackChoicesPerContent: access.workspace.customReactionsPerContent,
      advancedAnalyticsAndExport: access.workspace.advancedAnalyticsAndExport,
      premiumProfileDesigns: access.workspace.premiumProfileDesigns,
      weeklyPerformanceDigest: access.workspace.weeklyPerformanceDigest,
    };
    return json({
      ok: true, saleReady: false, scope: { userId, workspaceId },
      v2LimitsEnforced: process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED === "true",
      v2FeaturesEnabled: process.env.RAWAG_PLUS_V2_FEATURES_ENABLED === "true",
      personalPlanKeys: access.personalPlanKeys, workspacePlanKey: access.workspacePlanKey,
      account: access.account, workspace: base,
      quotaWarning: quota.managingMembers.used > quota.managingMembers.limit
        || quota.storageBytes.used > quota.storageBytes.limit
        ? "بعد از تغییر پلن، موارد قبلی حذف نمی‌شوند؛ افزودن مورد جدید تا آزاد شدن ظرفیت محدود است."
        : null,
    });
  } catch (error) {
    if (error instanceof WorkspaceError) return json({ ok: false, code: error.code, message: error.message }, error.httpStatus);
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PLUS_V2_SCHEMA_PENDING" }, 503);
    throw error;
  }
}
