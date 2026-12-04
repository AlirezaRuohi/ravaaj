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
    const canManageContent = canManageWorkspaceContent(membership.role);
    const contentTask = canManageContent
      ? loadDashboardOverviewContent({
          workspaceId,
          workspaceType: membership.workspace.type,
          userId,
        })
          .then((content) => ({ content, contentError: null }))
          .catch((error: unknown) => {
            logServerError("dashboard_overview_content_failed", error, { workspaceId });
            return {
              content: null,
              contentError: "اطلاعات محصولات و اقدام‌های این هویت دریافت نشد. دوباره تلاش کن.",
            };
          })
      : { content: null, contentError: null };

    const planTask = Promise.all([
      getWorkspaceEntitlementState(workspaceId),
      getWorkspaceQuotaUsage(workspaceId),
    ])
      .then(([entitlementState, usage]) => ({
        ok: true as const,
        key: entitlementState.plan.key,
        name: entitlementState.plan.name,
        isPlus: entitlementState.plan.key === "pro",
        usage,
      }))
      .catch((error: unknown) => {
        logServerError("dashboard_overview_plan_usage_failed", error, { workspaceId });
        return {
          ok: false as const,
          message: "اطلاعات پلن و مصرف امکانات دریافت نشد. دوباره تلاش کن.",
        };
      });

    const [publisher, { content, contentError }, plan] = await Promise.all([
      resolvePublisherIdentity(workspaceId),
      contentTask,
      planTask,
    ]);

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
