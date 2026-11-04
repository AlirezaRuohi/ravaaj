import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ payments: [], loggedIn: false });

  const rows = await prisma.payment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      gateway: { select: { displayName: true, mode: true } },
      campaign: { select: { slug: true, title: true } },
      need: { select: { slug: true, title: true } },
      allocations: { select: { source: true, amount: true } },
      cardTransferTopup: { select: { id: true, status: true } },
    },
  });

  const PREFIX = { campaign: "/hamrahi/", need: "/needs/", wallet: "/me?view=wallet" } as const;
  const LABEL = { campaign: "همراهی", need: "نیاز", wallet: "کیف پول" } as const;

  const payments = rows.map((p) => {
    const entityKind: keyof typeof PREFIX | null = p.purpose === "wallet_topup" ? "wallet" : p.campaignId ? "campaign" : p.needId ? "need" : null;
    const entitySlug = p.campaign?.slug ?? p.need?.slug ?? null;
    const entityName = p.purpose === "wallet_topup" ? "شارژ کیف پول" : p.campaign?.title ?? p.need?.title ?? null;
    const allocation = Object.fromEntries(p.allocations.map((row) => [row.source, row.amount])) as Record<string, number>;
    const method = p.method === "wallet" ? "کیف پول رواج" : p.method === "manual_card_to_card" ? "کارت‌به‌کارت" : p.method === "mixed" ? "ترکیبی کیف پول و درگاه" : p.gateway?.displayName ?? (p.mock ? "درگاه پرداخت رواج" : "پرداخت ثبت‌شده");
    return {
      orderCode: p.orderCode,
      title: p.title,
      amount: p.amount,
      status: p.status,
      method,
      purpose: p.purpose,
      walletCashAmount: allocation.wallet_cash ?? 0,
      walletBonusAmount: allocation.wallet_bonus ?? 0,
      gatewayAmount: allocation.gateway ?? 0,
      mock: p.mock,
      cardTransferId: p.cardTransferTopup?.id ?? null,
      cardTransferStatus: p.cardTransferTopup?.status ?? null,
      refundRequestable: p.purpose === "need_support" && p.method === "manual_card_to_card" && p.status === "success" && !p.mock && Boolean(p.verifiedAt) && p.cardTransferTopup?.status === "approved",
      entityKind,
      entityLabel: entityKind ? LABEL[entityKind] : null,
      entityName,
      entityHref: entityKind === "wallet" ? PREFIX.wallet : entityKind && entitySlug ? `${PREFIX[entityKind]}${encodeURIComponent(entitySlug)}` : null,
      createdAt: p.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ payments, loggedIn: true });
}
