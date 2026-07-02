import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ campaigns: [], loggedIn: false });

  const rows = await prisma.campaign.findMany({
    where: { creatorId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const campaigns = rows.map((c) => {
    const meta = (c.metadata ?? {}) as Record<string, unknown>;
    return {
      slug: c.slug,
      title: c.title,
      subtitle: c.summary ?? (c.description ?? "").slice(0, 120),
      description: c.description ?? "",
      type: c.type ?? "hamrahi",
      status: c.status,
      targetAmount: c.targetAmount ?? 0,
      currentAmount: c.currentAmount,
      supporterCount: c.supporterCount,
      giftStatus: typeof meta.giftStatus === "string" ? (meta.giftStatus as string) : "pending",
      createdAt: c.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ campaigns, loggedIn: true });
}
