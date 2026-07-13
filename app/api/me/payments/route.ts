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
    include: { gateway: { select: { displayName: true, mode: true } } },
  });

  const PREFIX: Record<string, string> = { product: "/products/", campaign: "/hamrahi/", need: "/needs/" };
  const LABEL: Record<string, string> = { product: "محصول", campaign: "همراهی", need: "نیاز" };

  const payments = rows.map((p) => {
    const meta = (p.metadata ?? {}) as Record<string, unknown>;
    const entityKind = (meta.entityKind as string | null) ?? null;
    const entitySlug = (meta.entitySlug as string | null) ?? null;
    const entityName = (meta.entityName as string | null) ?? null;
    return {
      orderCode: p.orderCode,
      title: p.title,
      amount: p.amount,
      status: p.status,
      method: p.gateway?.displayName ?? (p.mock ? "درگاه آزمایشی رواج" : "پرداخت ثبت‌شده"),
      mock: p.mock,
      entityKind,
      entityLabel: entityKind ? LABEL[entityKind] ?? null : null,
      entityName,
      entityHref: entityKind && entitySlug ? `${PREFIX[entityKind]}${encodeURIComponent(entitySlug)}` : null,
      createdAt: p.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ payments, loggedIn: true });
}
