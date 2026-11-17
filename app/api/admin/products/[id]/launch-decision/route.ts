import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { decideAdminProductLaunch } from "@/lib/admin/product-management";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";

export const dynamic = "force-dynamic";

const decisionSchema = z.object({
  decision: z.enum(["scheduled", "immediate"]),
}).strict();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "برای ادامه وارد پنل ادمین شو." }, { status: 401 });
  if (!hasPermission(session, "products.approve")) {
    return NextResponse.json({ error: "مجوز تأیید محصول را نداری." }, { status: 403 });
  }
  const quota = await consumeRateLimit({
    namespace: "admin-product-launch-decision",
    identifier: session.adminId,
    limit: 60,
    windowSeconds: 60 * 60,
  });
  if (!quota.allowed) return rateLimitResponse(quota.retryAfter);
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "نوع تأیید محصول نامعتبر است." }, { status: 400 });

  return withPublicDiscoveryMutation(async () => {
    const { id } = await params;
    try {
      const result = await decideAdminProductLaunch(id, parsed.data.decision, {
        actorEmail: session.email,
        actorAdminId: session.adminId,
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
      return NextResponse.json({ data: result.data, message: result.message });
    } catch (error) {
      console.error("[admin:product-launch-decision]", error);
      return NextResponse.json({ error: "ثبت تصمیم انتشار انجام نشد." }, { status: 500 });
    }
  });
}
