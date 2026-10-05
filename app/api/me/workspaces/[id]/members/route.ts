import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import {
  createWorkspaceAccessInvite,
  listWorkspaceAccessState,
} from "@/lib/workspaces/access-management";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 8 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/members/route.ts:GET",
    "دریافت افراد دارای دسترسی",
    async () => {
      const userId = await getSessionUserId();
      if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
      const { id } = await params;
      return json(await listWorkspaceAccessState(userId, id));
    },
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/members/route.ts:POST",
    "ثبت دعوت دسترسی",
    async () => {
      if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
      const userId = await getSessionUserId();
      if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
      const limited = await authenticatedWriteRateLimit("workspace-access-invite", userId, {
        limit: 30,
        windowSeconds: 10 * 60,
      });
      if (limited) return limited;

      const raw = await request.text().catch(() => "");
      if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
        return json({ message: "حجم درخواست بیش از حد مجاز است." }, 413);
      }
      let body: { identifier?: unknown; role?: unknown };
      try {
        const parsed = JSON.parse(raw || "{}");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
        body = parsed as typeof body;
      } catch {
        return json({ message: "اطلاعات ارسالی معتبر نیست." }, 400);
      }

      const { id } = await params;
      const invite = await createWorkspaceAccessInvite({
        actorUserId: userId,
        workspaceId: id,
        identifier: typeof body.identifier === "string" ? body.identifier : "",
        role: body.role,
      });
      return json({ ok: true, invite }, 201);
    },
  );
}
