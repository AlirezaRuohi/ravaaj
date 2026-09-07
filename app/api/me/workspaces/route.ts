import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { OrganizationType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { createOrganizationWorkspace, listUserWorkspaces } from "@/lib/workspaces/service";
import { getRequestedWorkspaceId, setActiveWorkspaceCookie } from "@/lib/workspaces/context";
import {
  workspaceIdentityCapabilities,
  workspaceIdentityRelationship,
  workspaceIdentitySortRank,
} from "@/lib/workspaces/identity";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";

function noStore(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
}

export async function GET() {
  return withWorkspaceErrors("app/api/me/workspaces/route.ts:GET", "دریافت اطلاعات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return noStore({ workspaces: [], activeWorkspaceId: null, loggedIn: false }, 401);
    try {
      const workspaces = (await listUserWorkspaces(userId))
        .map((item) => {
          const relationship = workspaceIdentityRelationship(item.type, item.role);
          return {
            ...item,
            relationship,
            capabilities: workspaceIdentityCapabilities(item.role),
          };
        })
        .sort((a, b) => {
          const relationshipOrder = workspaceIdentitySortRank(a.relationship) - workspaceIdentitySortRank(b.relationship);
          if (relationshipOrder !== 0) return relationshipOrder;
          return a.displayName.localeCompare(b.displayName, "fa");
        });
      const requested = await getRequestedWorkspaceId();
      const activeWorkspaceId = workspaces.some((item) => item.id === requested)
        ? requested
        : workspaces.find((item) => item.type === "personal")?.id ?? workspaces[0]?.id ?? null;
      if (activeWorkspaceId && requested !== activeWorkspaceId) await setActiveWorkspaceCookie(activeWorkspaceId);
      return noStore({ workspaces, activeWorkspaceId, loggedIn: true });
    } catch (error) {
      // Workspace tables arrive through an additive migration. During a rolling
      // deploy the new application can receive traffic before that migration is
      // applied. Identity selection must not turn the rest of the dashboard into
      // a stream of 500 responses while the database catches up.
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
  return withWorkspaceErrors("app/api/me/workspaces/route.ts:POST", "ساخت فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return noStore({ message: "ابتدا وارد رواج شو." }, 401);
    const limit = await consumeRateLimit({ namespace: "workspace-create", identifier: userId, limit: 5, windowSeconds: 24 * 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
    const body = (await request.json().catch(() => null)) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات ارسالی معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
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
      // Creating a company/team must not silently change who the user is acting
      // on behalf of. The active identity changes only through the explicit
      // /active action after the user chooses it in the dashboard.
      return noStore({ ok: true, workspace }, 201);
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
}
