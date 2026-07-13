import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { listAvailablePaymentGateways } from "@/lib/payments/gateways";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای مشاهده درگاه‌های پرداخت وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "payment-gateways", identifier: `${userId}:${getClientIp(request)}`, limit: 60, windowSeconds: 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const gateways = await listAvailablePaymentGateways(userId);
  return NextResponse.json({ gateways });
}

