import { NextResponse } from "next/server";
import { OrganizationType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { createOrganizationWorkspace, listUserWorkspaces } from "@/lib/workspaces/service";
import { getRequestedWorkspaceId, setActiveWorkspaceCookie } from "@/lib/workspaces/context";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

function noStore(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return noStore({ workspaces: [], activeWorkspaceId: null, loggedIn: false }, 401);
  const workspaces = await listUserWorkspaces(userId);
  const requested = await getRequestedWorkspaceId();
  const activeWorkspaceId = workspaces.some((item) => item.id === requested)
    ? requested
    : workspaces.find((item) => item.type === "personal")?.id ?? workspaces[0]?.id ?? null;
  if (activeWorkspaceId && requested !== activeWorkspaceId) await setActiveWorkspaceCookie(activeWorkspaceId);
  return noStore({ workspaces, activeWorkspaceId, loggedIn: true });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return noStore({ message: "ابتدا وارد رواج شو." }, 401);
  const limit = await consumeRateLimit({ namespace: "workspace-create", identifier: userId, limit: 5, windowSeconds: 24 * 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const workspace = await createOrganizationWorkspace({
      userId,
      displayName: String(body.displayName ?? ""),
      slug: typeof body.slug === "string" ? body.slug : undefined,
      organizationType: String(body.organizationType ?? "other") as OrganizationType,
      websiteUrl: typeof body.websiteUrl === "string" ? body.websiteUrl : undefined,
      industry: typeof body.industry === "string" ? body.industry : undefined,
      city: typeof body.city === "string" ? body.city : undefined,
    });
    await setActiveWorkspaceCookie(workspace.id);
    return noStore({ ok: true, workspace, activeWorkspaceId: workspace.id }, 201);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") return noStore({ message: "این شناسه برای یک حساب دیگر استفاده شده است." }, 409);
    return noStore({ message: error instanceof Error ? error.message : "ساخت فضای کاری ناموفق بود." }, 400);
  }
}
