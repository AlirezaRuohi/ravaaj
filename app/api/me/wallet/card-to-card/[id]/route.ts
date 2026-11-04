import { NextResponse } from "next/server";
import { PaymentPurpose } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { cardTransferStatus } from "@/lib/payments/card-transfer";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const { id } = await params;
  if (id.length > 100) return NextResponse.json({ message: "شناسه نامعتبر است." }, { status: 400 });
  const row = await prisma.cardTransferTopup.findFirst({
    where: { id, userId },
    select: { id: true, amount: true, cardNumber: true, cardholderName: true, bankName: true, expiresAt: true, status: true, createdAt: true, submittedAt: true, reviewedAt: true, reviewReason: true, transferReference: true,
      payment: { select: { orderCode: true, purpose: true, campaign: { select: { title: true, slug: true } }, need: { select: { title: true, slug: true } } } },
    },
  });
  if (!row) return NextResponse.json({ message: "درخواست کارت‌به‌کارت پیدا نشد." }, { status: 404 });
  const { payment, ...topup } = row;
  return NextResponse.json({ topup: { ...topup, orderCode: payment.orderCode, purpose: payment.purpose === PaymentPurpose.campaign_support ? "campaign_support" : payment.purpose === PaymentPurpose.need_support ? "need_support" : "wallet_topup", campaignTitle: payment.campaign?.title ?? null, campaignSlug: payment.campaign?.slug ?? null, needTitle: payment.need?.title ?? null, needSlug: payment.need?.slug ?? null, status: cardTransferStatus(row), hasReceipt: Boolean(row.submittedAt) } }, { headers: { "Cache-Control": "private, no-store" } });
}
