import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getWorkspaceQuotaUsage } from "@/lib/revenue/quotas";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  return withWorkspaceSchemaFallback("me:revenue-entitlements", async () => {
    const membership = await getActiveWorkspaceForUser(userId);
    const [state, usage] = await Promise.all([
      getWorkspaceEntitlementState(membership.workspace.id),
      getWorkspaceQuotaUsage(membership.workspace.id),
    ]);
    return NextResponse.json({
      ok: true,
      workspaceId: membership.workspace.id,
      ...state,
      usage,
    });
  }, workspaceSchemaPendingResponse);
}
