import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { OrganizationType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { createOrganizationWorkspace, listUserWorkspaces } from "@/lib/workspaces/service";
import { getRequestedWorkspaceId, setActiveWorkspaceCookie } from "@/lib/workspaces/context";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { resolvePublisherIdentities } from "@/lib/public-profiles/publisher-identity";

export const dynamic = "force-dynamic";

function noStore(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
}

export async function GET() {
  return withWorkspaceErrors("app/api/me/workspaces/route.ts:GET", "دریافت اطلاعات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return noStore({ workspaces: [], activeWorkspaceId: null, loggedIn: false }, 401);
    try {
      const workspaces = await listUserWorkspaces(userId);
      const requested = await getRequestedWorkspaceId();
      const activeWorkspaceId = workspaces.some((item) => item.id === requested)
        ? requested
        : workspaces.find((item) => item.type === "personal")?.id ?? workspaces[0]?.id ?? null;
      if (activeWorkspaceId && requested !== activeWorkspaceId) await setActiveWorkspaceCookie(activeWorkspaceId);

      const publicIdentities = await resolvePublisherIdentities(workspaces.map((item) => item.id));
      const safeWorkspaces = workspaces.map((workspace) => {
        const publisher = publicIdentities.get(workspace.id);
        return {
          ...workspace,
          displayName: publisher?.displayName ?? "سازنده رواج",
          avatar: publisher?.image ?? null,
          bio: publisher?.bio ?? null,
          websiteUrl: publisher?.websiteUrl ?? null,
          plusBadge: publisher?.plusBadge === true,
          publicProfileHref: publisher?.profileHref ?? null,
          displayType: publisher?.displayType ?? (workspace.type === "personal" ? "person" : "organization"),
        };
      });
      return noStore({ workspaces: safeWorkspaces, activeWorkspaceId, loggedIn: true });
    } catch (error) {
      // Workspace tables arrive through an additive migration. During a rolling
      // deploy the new application can receive traffic before that migration is
      // applied. The optional header switcher must not turn public pages such as
      // search into a stream of 500 responses while the database catches up.
      if (!isDatabaseSchemaDriftError(error)) throw error;
      console.warn("[me:workspaces] workspace schema unavailable; returning an empty degraded list");
      return noStore({
        workspaces: [],
        activeWorkspaceId: null,
        loggedIn: true,
        degraded: true,
        code: "WORKSPACE_SCHEMA_PENDING",
      });
    }
  });
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors("app/api/me/workspaces/route.ts:POST", "ساخت فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return noStore({ message: "ابتدا وارد رواج شو." }, 401);
    const limit = await consumeRateLimit({ namespace: "workspace-create", identifier: userId, limit: 5, windowSeconds: 24 * 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
    const bodyResult = await readBoundedJsonObject(request, 32 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;
    const allowedTextFields = ["displayName", "slug", "organizationType", "websiteUrl", "industry", "city"];
    if (allowedTextFields.some((field) => body[field] !== undefined && body[field] !== null && typeof body[field] !== "string")) {
      return NextResponse.json({ message: "فیلدهای فضای کاری باید متن معتبر باشند." }, { status: 400 });
    }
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
      if (isDatabaseSchemaDriftError(error)) {
        return noStore({
          message: "ساخت فضای کاری تا پایان به‌روزرسانی دیتابیس موقتاً در دسترس نیست.",
          code: "WORKSPACE_SCHEMA_PENDING",
        }, 503);
      }
      throw error;
    }
  });

  });
}
