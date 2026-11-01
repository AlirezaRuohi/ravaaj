import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { checkSlugAccess, hasPermission } from "@/lib/auth/admin-rbac";
import { moderateMediaAsset } from "@/lib/media/moderation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  action: z.enum(["approve", "reject", "quarantine", "soft_delete"]),
  reason: z.string().trim().max(1000).optional(),
}).strict();

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return Boolean(host && new URL(origin).host === host);
  } catch {
    return false;
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const admin = await getAdminSession();
  if (
    !admin ||
    !hasPermission(admin, [
      "product_media.approve",
      "product_media.reject",
      "product_media.hide",
      "risk.manage",
    ])
  ) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "درخواست Moderation معتبر نیست." }, { status: 400 });
  }
  if (parsed.data.action === "soft_delete") {
    const access = checkSlugAccess(admin, "media", "delete");
    if (access !== true) return NextResponse.json({ ok: false, message: access.error }, { status: 403 });
    if (parsed.data.reason && parsed.data.reason.trim().length < 5) {
      return NextResponse.json({ ok: false, message: "دلیل حذف باید حداقل ۵ نویسه باشد." }, { status: 400 });
    }
  }
  const { id } = await params;
  const result = await moderateMediaAsset({
    id: decodeURIComponent(id),
    ...parsed.data,
    context: {
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      uploadedByType: "admin",
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
  });
  return NextResponse.json(result, { status: result.ok ? 200 : result.status });
}
