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
    },
  });

  const PREFIX = { campaign: "/hamrahi/", need: "/needs/" } as const;
  const LABEL = { campaign: "همراهی", need: "نیاز" } as const;

  const payments = rows.map((p) => {
    const entityKind: keyof typeof PREFIX | null = p.campaignId ? "campaign" : p.needId ? "need" : null;
    const entitySlug = p.campaign?.slug ?? p.need?.slug ?? null;
    const entityName = p.campaign?.title ?? p.need?.title ?? null;
    return {
      orderCode: p.orderCode,
      title: p.title,
      amount: p.amount,
      status: p.status,
      method: p.gateway?.displayName ?? (p.mock ? "درگاه آزمایشی رواج" : "پرداخت ثبت‌شده"),
      mock: p.mock,
      entityKind,
      entityLabel: entityKind ? LABEL[entityKind] : null,
      entityName,
      entityHref: entityKind && entitySlug ? `${PREFIX[entityKind]}${encodeURIComponent(entitySlug)}` : null,
      createdAt: p.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ payments, loggedIn: true });
}
