import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { reportMediaAsset } from "@/lib/media/moderation";
import { consumeRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  reason: z.string().trim().min(2).max(120),
  note: z.string().trim().max(1000).optional(),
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
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });
  const limited = await consumeRateLimit({
    namespace: "media-report-user",
    identifier: userId,
    limit: 20,
    windowSeconds: 24 * 60 * 60,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false, message: "تعداد گزارش‌های امروز بیش از حد مجاز است." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
    );
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "گزارش معتبر نیست." }, { status: 400 });
  }
  const { id } = await params;
  const result = await reportMediaAsset({
    mediaId: decodeURIComponent(id),
    userId,
    ...parsed.data,
    context: {
      userId,
      uploadedByType: "user",
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
  });
  return NextResponse.json(result, { status: result.status });
}
