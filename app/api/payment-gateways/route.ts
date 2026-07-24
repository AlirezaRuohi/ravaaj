import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isCreatorSettlementVerified } from "@/lib/campaign-settlement";
import { decodeSlug } from "@/lib/slugify";
import { listAvailablePaymentGateways } from "@/lib/payments/gateways";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای مشاهده درگاه‌های پرداخت وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "payment-gateways", identifier: `${userId}:${getClientIp(request)}`, limit: 60, windowSeconds: 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const campaignSlug = new URL(request.url).searchParams.get("campaign")?.trim() ?? "";
  if (!campaignSlug) {
    const gateways = await listAvailablePaymentGateways(userId);
    return NextResponse.json({ gateways });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(campaignSlug) },
    select: {
      lifecycleStatus: true,
      paymentEnabled: true,
      endAt: true,
      metadata: true,
      creator: { select: { creator: { select: { metadata: true } } } },
    },
  });
  if (!campaign) return NextResponse.json({ message: "همراهی برای انتخاب درگاه پیدا نشد." }, { status: 404 });

  const settlementVerified = isCreatorSettlementVerified(campaign.creator?.creator?.metadata);
  const gateways = await listAvailablePaymentGateways(userId, { campaign, settlementVerified });
  return NextResponse.json({ gateways });
}
