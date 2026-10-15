import { NextResponse } from "next/server";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { WorkspaceError } from "@/lib/workspaces/errors";
import { requestedRevenueWorkspaceId, resolveRevenueWorkspaceMembership } from "@/lib/revenue/revenue-center";
import { resolvePlusV2Access } from "@/lib/revenue/plus-v2-access";

export const dynamic = "force-dynamic";

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, requestedRevenueWorkspaceId(request));
    const workspaceId = membership.workspace.id;
    const now = new Date();
    const subscriptions = await prisma.plusV2Subscription.findMany({
      where: {
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
        OR: [{ ownerUserId: userId }, { workspaceId }],
      },
      select: {
        id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
        billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true,
      },
      take: 100,
    });
    const access = resolvePlusV2Access({ userId, workspaceId, subscriptions, now });
    return privateJson({
      ok: true,
      scope: { workspaceId, userId },
      entitlementSource: "plus_v2_only",
      legacySubscriptionsUnaffected: true,
      saleReady: false,
      ...access,
    });
  } catch (error) {
    if (error instanceof WorkspaceError) return privateJson({ ok: false, code: error.code, message: error.message }, error.httpStatus);
    if (isDatabaseSchemaDriftError(error)) {
      return privateJson({
        ok: false, code: "PLUS_V2_SCHEMA_PENDING",
        message: "زیرساخت نسخه جدید رواج پلاس هنوز در این محیط فعال نشده است.",
        saleReady: false,
      }, 503);
    }
    throw error;
  }
}
