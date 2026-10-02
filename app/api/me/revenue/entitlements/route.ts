import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getWorkspaceQuotaUsage } from "@/lib/revenue/quotas";
import {
  buildRevenuePlanCatalog,
  requestedRevenueWorkspaceId,
  resolveRevenueWorkspaceMembership,
  revenueRoleSummary,
} from "@/lib/revenue/revenue-center";
import {
  RAWAG_FREE_PLAN_KEY,
  RAWAG_PLAN_DISPLAY_NAMES,
  RAWAG_PLUS_PLAN_KEY,
} from "@/lib/revenue/plus-contract";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const requestedWorkspaceId = requestedRevenueWorkspaceId(request);

  try {
    return await withWorkspaceSchemaFallback("me:revenue-entitlements", async () => {
      const membership = await resolveRevenueWorkspaceMembership(userId, requestedWorkspaceId);
      const workspaceId = membership.workspace.id;
      const [state, usage, plans] = await Promise.all([
        getWorkspaceEntitlementState(workspaceId),
        getWorkspaceQuotaUsage(workspaceId),
        prisma.plan.findMany({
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
        }),
      ]);
      return privateJson({
        ok: true,
        workspace: {
          id: workspaceId,
          displayName: membership.workspace.displayName,
          type: membership.workspace.type,
        },
        ...revenueRoleSummary(membership.role),
        plan: {
          key: state.plan.key,
          name: state.plan.key === RAWAG_PLUS_PLAN_KEY
            ? RAWAG_PLAN_DISPLAY_NAMES.pro
            : RAWAG_PLAN_DISPLAY_NAMES.free,
        },
        limits: state.limits,
        usage,
        catalog: buildRevenuePlanCatalog(plans),
      });
    }, workspaceSchemaPendingResponse);
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return privateJson({ ok: false, code: error.code, message: error.message }, error.httpStatus);
    }
    throw error;
  }
}
