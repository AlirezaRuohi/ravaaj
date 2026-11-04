import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { withApiErrors } from "@/lib/http/api-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  return withApiErrors("app/api/me/need-payment-interests/route.ts:GET", "دریافت آمادگی‌های پرداخت", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

    const signals = await prisma.needDemandSignal.findMany({
      where: { userId, type: "willing_to_pay" },
      orderBy: { createdAt: "desc" },
      select: {
        amount: true,
        createdAt: true,
        updatedAt: true,
        need: {
          select: {
            slug: true,
            title: true,
            status: true,
            contentKind: true,
          },
        },
      },
    });

    const items = signals
      .filter((signal) => signal.need.contentKind === "need")
      .map((signal) => ({
        slug: signal.need.slug,
        title: signal.need.title,
        amount: signal.amount,
        createdAt: signal.createdAt.toISOString(),
        updatedAt: signal.updatedAt.toISOString(),
        isPublic: signal.need.status === "approved" || signal.need.status === "published",
      }));

    return NextResponse.json({ items }, {
      headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
    });
  });
}
