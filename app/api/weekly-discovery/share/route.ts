import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// شمارنده‌ی واقعیِ «چندمین نفری هستی که این کارت را به اشتراک می‌گذاری».
// با Redis اتمیک است؛ پایه‌ی ۲۳۳ تا اولین اشتراکِ واقعی «۲۳۴مین» شود (تداومِ عدد قبلی).
const KEY = "weekly-discovery:share-count:w20";
const BASE = 233;

// اگر Redis در دسترس نباشد، خروجیِ پیش‌فرض می‌دهیم تا قابلیت نشکند.
export async function GET() {
  try {
    const value = await redis.get(KEY);
    return NextResponse.json({ count: value ? Number(value) : BASE });
  } catch {
    return NextResponse.json({ count: BASE });
  }
}

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit({ namespace: "weekly-share", identifier: getClientIp(request), limit: 10, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
    // فقط اگر هنوز ساخته نشده، با پایه مقداردهی می‌شود؛ سپس یک واحد بالا می‌رود.
    await redis.set(KEY, String(BASE), "NX");
    const position = await redis.incr(KEY);
    return NextResponse.json({ position });
  } catch {
    return NextResponse.json({ position: BASE + 1 });
  }
}
