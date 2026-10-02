import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { loadDashboardOverviewContent } from "@/lib/dashboard/overview";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getWorkspaceQuotaUsage } from "@/lib/revenue/quotas";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { logServerError } from "@/lib/observability/safe-log";

export const dynamic = "force-dynamic";

function noStore(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return noStore({ ok: false, message: "ابتدا وارد رواج شو." }, 401);

  const requestedWorkspaceId =
    new URL(request.url).searchParams.get("workspaceId")?.trim() || null;

  try {
    const membership = requestedWorkspaceId
      ? await getWorkspaceMembership(userId, requestedWorkspaceId)
      : await getActiveWorkspaceForUser(userId);

    if (
      !membership ||
      membership.status !== "active" ||
      membership.workspace.status !== "active"
    ) {
      return noStore({ ok: false, message: "به این هویت دسترسی نداری." }, 403);
    }

    const workspaceId = membership.workspace.id;
    const [publisher, canManageContent] = await Promise.all([
      resolvePublisherIdentity(workspaceId),
      Promise.resolve(canManageWorkspaceContent(membership.role)),
    ]);

    let content = null;
    let contentError: string | null = null;
    if (canManageContent) {
      try {
        content = await loadDashboardOverviewContent({
          workspaceId,
          workspaceType: membership.workspace.type,
          userId,
        });
      } catch (error) {
        logServerError("dashboard_overview_content_failed", error, { workspaceId });
        contentError = "اطلاعات محصولات و اقدام‌های این هویت دریافت نشد. دوباره تلاش کن.";
      }
    }

    let plan:
      | {
          ok: true;
          key: string;
          name: string;
          isPlus: boolean;
          usage: Awaited<ReturnType<typeof getWorkspaceQuotaUsage>>;
        }
      | { ok: false; message: string };

    try {
      const [entitlementState, usage] = await Promise.all([
        getWorkspaceEntitlementState(workspaceId),
        getWorkspaceQuotaUsage(workspaceId),
      ]);
      plan = {
        ok: true,
        key: entitlementState.plan.key,
        name: entitlementState.plan.name,
        isPlus: entitlementState.plan.key === "pro",
        usage,
      };
    } catch (error) {
      logServerError("dashboard_overview_plan_usage_failed", error, { workspaceId });
      plan = {
        ok: false,
        message: "اطلاعات پلن و مصرف امکانات دریافت نشد. دوباره تلاش کن.",
      };
    }

    return noStore({
      ok: true,
      workspace: {
        id: workspaceId,
        type: membership.workspace.type,
        role: membership.role,
        displayName: publisher.displayName,
        image: publisher.image,
        plusBadge: publisher.plusBadge,
        profileHref: publisher.profileHref,
        canManageContent,
      },
      content,
      contentError,
      plan,
    });
  } catch (error) {
    logServerError("dashboard_overview_failed", error);
    return noStore(
      {
        ok: false,
        message: "نمای کلی این هویت دریافت نشد. دوباره تلاش کن.",
      },
      500,
    );
  }
}
