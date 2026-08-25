import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  return withWorkspaceSchemaFallback("me:revenue-entitlements", async () => {
    const membership = await getActiveWorkspaceForUser(userId);
    const state = await getWorkspaceEntitlementState(membership.workspace.id);
    return NextResponse.json({ ok: true, workspaceId: membership.workspace.id, ...state });
  }, workspaceSchemaPendingResponse);
}
