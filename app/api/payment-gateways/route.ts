import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { campaignCheckoutSettlementReady } from "@/lib/payments/campaign-settlement-access";
import { campaignWalletCanProcess } from "@/lib/payments/gateways";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
import { normalizeCardNumber } from "@/lib/payments/card-transfer";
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
      ownerWorkspaceId: true,
      creatorId: true,
      lifecycleStatus: true,
      paymentEnabled: true,
      endAt: true,
      metadata: true,
      creator: { select: { creator: { select: { metadata: true } } } },
    },
  });
  if (!campaign) return NextResponse.json({ message: "همراهی برای انتخاب درگاه پیدا نشد." }, { status: 404 });

  const settlementVerified = await campaignCheckoutSettlementReady(campaign);
  const gateways = await listAvailablePaymentGateways(userId, { campaign, settlementVerified });
  if (campaignWalletCanProcess(campaign, settlementVerified)) {
    const config = await prisma.cardTransferConfig.findUnique({ where: { id: "main" } });
    if (config?.enabled && normalizeCardNumber(config.cardNumber) && config.cardholderName && config.bankName && privateBlobCommandOptions()) {
      gateways.push({
        key: "card-to-card",
        displayName: "کارت‌به‌کارت",
        description: "۱۵ دقیقه فرصت ارسال رسید؛ تخصیص وجه پس از تأیید ادمین",
        brand: "ravaj",
        mode: "live",
      });
    }
  }
  return NextResponse.json({ gateways });
}
