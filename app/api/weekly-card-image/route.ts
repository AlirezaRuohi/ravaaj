import { NextRequest, NextResponse } from "next/server";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const limit = await consumeRateLimit({
    namespace: "weekly-card-image",
    identifier: getClientIp(request),
    limit: 20,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  // PNG کارت مستقیماً در مرورگر کاربر ساخته می‌شود. اجرای Chromium/Playwright
  // در تابع سرور Vercel به باینری مرورگر وابسته بود و در Production با 500 شکست می‌خورد.
  return NextResponse.json(
    {
      error: "ساخت تصویر کارت در مرورگر انجام می‌شود.",
      code: "WEEKLY_CARD_CLIENT_RENDER",
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
