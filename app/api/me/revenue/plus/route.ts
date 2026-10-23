import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getWorkspaceQuotaUsage } from "@/lib/revenue/quotas";
import { PLUS_V2_PLANS, PLUS_V2_PLAN_KEYS } from "@/lib/revenue/plus-v2-contract";
import { PLUS_ADDONS, PLUS_ADDON_CATEGORIES } from "@/lib/revenue/plus-v2-addons";
import { plusAddonUnitPrice } from "@/lib/revenue/plus-addon-card-config";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import { requestedRevenueWorkspaceId, resolveRevenueWorkspaceMembership, revenueRoleSummary } from "@/lib/revenue/revenue-center";
import { withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return respond({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  try {
    return await withWorkspaceSchemaFallback("me:rawag-plus", async () => {
      const membership = await resolveRevenueWorkspaceMembership(userId, requestedRevenueWorkspaceId(request));
      const workspaceId = membership.workspace.id;
      const [state, usage, plans, addonStates] = await Promise.all([
        getWorkspaceEntitlementState(workspaceId),
        getWorkspaceQuotaUsage(workspaceId),
        prisma.plan.findMany({
          where: { key: { in: [...PLUS_V2_PLAN_KEYS] } },
          select: { key: true, name: true, monthlyPrice: true, currency: true, active: true },
        }),
        readPlusPublicAddonStates(),
      ]);
      return respond({
        ok: true,
        workspace: { id: workspaceId, name: membership.workspace.displayName, type: membership.workspace.type },
        ...revenueRoleSummary(membership.role),
        current: {
          key: state.plan.key, name: state.plan.name,
          accessSource: state.subscription?.accessSource ?? null,
          periodEnd: state.subscription?.currentPeriodEnd?.toISOString() ?? null,
        },
        usage: { members: usage.managingMembers, storageBytes: usage.storageBytes },
        plans: PLUS_V2_PLAN_KEYS.map((key) => {
          const contract = PLUS_V2_PLANS[key];
          const configured = plans.find((row) => row.key === key);
          return {
            key, name: contract.name, description: contract.description,
            audience: contract.audience,
            memberLimit: contract.memberLimit, mediaMiB: contract.mediaMiBPerContent,
            storageMiB: contract.workspaceStorageMiB,
            account: contract.account,
            workspaceBenefits: contract.workspace,
            price: configured?.active && configured.monthlyPrice > 0 ? configured.monthlyPrice : null,
            currency: configured?.currency ?? "IRT", configured: configured?.active === true,
            // No V2 checkout flow exists yet. Never manufacture a purchase action.
            purchaseEnabled: false,
          };
        }),
        categories: PLUS_ADDON_CATEGORIES,
        addons: PLUS_ADDONS.filter((addon) => addonStates[addon.id]?.visible).map((addon) => ({
          id: addon.id, title: addon.title, description: addon.description, details: addon.details, unitPrice: plusAddonUnitPrice(addon.id),
          unit: addon.unit, category: addon.category, image: addon.image,
          enabled: addonStates[addon.id].enabled,
          deliveryReady: addonStates[addon.id].deliveryReady,
          orderable: addonStates[addon.id].orderable,
        })),
      });
    }, workspaceSchemaPendingResponse);
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return respond({ ok: false, code: error.code, message: error.message }, error.httpStatus);
    }
    console.error("[me:rawag-plus]", error instanceof Error ? error.name : "UNKNOWN");
    return respond({ ok: false, message: "اطلاعات رواج پلاس دریافت نشد. دوباره تلاش کن." }, 503);
  }
}
