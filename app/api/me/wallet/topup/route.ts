import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { CAMPAIGN_PAYMENT_MAX, CAMPAIGN_PAYMENT_MIN } from "@/lib/campaign-rules";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { deviceFingerprintFromRequest } from "@/lib/payments/gateway-callback";
import { createWalletTopupAttemptToken } from "@/lib/payments/topup-attempt";
import { parseLocalizedIntegerAmount } from "@/lib/validation/dashboard-input-validation";

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای شارژ کیف پول ابتدا وارد شو." }, { status: 401 });

  const clientIp = getClientIp(request);
  const deviceFingerprint = deviceFingerprintFromRequest(request);
  const limits = await Promise.all([
    consumeRateLimit({ namespace: "wallet-topup-start-user-hour", identifier: userId, limit: 5, windowSeconds: 60 * 60 }),
    consumeRateLimit({ namespace: "wallet-topup-start-user-day", identifier: userId, limit: 20, windowSeconds: 24 * 60 * 60 }),
    consumeRateLimit({ namespace: "wallet-topup-start-ip-hour", identifier: clientIp, limit: 10, windowSeconds: 60 * 60 }),
    consumeRateLimit({ namespace: "wallet-topup-start-device-hour", identifier: deviceFingerprint, limit: 5, windowSeconds: 60 * 60 }),
  ]);
  const rejected = limits.find((limit) => !limit.allowed);
  if (rejected) return rateLimitResponse(rejected.retryAfter);

  const bodyResult = await readBoundedJsonObject(request, 2 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (Object.keys(body).some((key) => key !== "amount")) return NextResponse.json({ message: "درخواست شارژ شامل فیلد ناشناخته است." }, { status: 400 });
  const amount = parseLocalizedIntegerAmount(body.amount, { min: CAMPAIGN_PAYMENT_MIN, max: CAMPAIGN_PAYMENT_MAX });
  if (amount === null) {
    return NextResponse.json({ message: "مبلغ شارژ باید بین ۱۰ هزار تا یک میلیارد تومان باشد." }, { status: 400 });
  }
  const attempt = createWalletTopupAttemptToken({ userId, amount });
  const href = `/payment/gateway?purpose=wallet_topup&amount=${encodeURIComponent(`${amount} تومان`)}&title=${encodeURIComponent("شارژ کیف پول رواج")}&attempt=${encodeURIComponent(attempt)}`;
  return NextResponse.json({ ok: true, href, amount, attempt });
}
