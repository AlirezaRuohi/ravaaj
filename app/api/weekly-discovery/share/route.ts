import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function counterKey() {
  const period = getCurrentWeeklyPeriod();
  return {
    key: `weekly-discovery:share-count:${period.key}`,
    period,
  };
}

export async function GET() {
  const { key, period } = counterKey();

  try {
    const value = await redis.get(key);
    const count = value ? Number(value) : 0;
    return NextResponse.json({
      count: Number.isFinite(count) && count > 0 ? Math.floor(count) : 0,
      weekKey: period.key,
    });
  } catch {
    return NextResponse.json({ count: 0, weekKey: period.key });
  }
}

export async function POST(request: Request) {
  const limit = await consumeRateLimit({
    namespace: "weekly-share",
    identifier: getClientIp(request),
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const { key, period } = counterKey();

  try {
    const count = await redis.incr(key);
    return NextResponse.json({ count, weekKey: period.key });
  } catch {
    return NextResponse.json(
      {
        error: "ثبت شمارنده اشتراک انجام نشد.",
        count: null,
        weekKey: period.key,
      },
      { status: 503 },
    );
  }
}
