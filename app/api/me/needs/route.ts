import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ needs: [], loggedIn: false });

  const rows = await prisma.need.findMany({
    where: { authorUserId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const needs = rows.map((n) => {
    const meta = (n.metadata ?? {}) as Record<string, unknown>;
    return {
    slug: n.slug,
    title: n.title,
    subtitle: n.description.slice(0, 120),
    description: n.description,
    category: n.category ?? "",
    status: n.status,
    wants: n.wantsCount,
    testers: n.testersCount,
    cover: (typeof meta.coverImage === "string" && meta.coverImage) || (typeof meta.cover === "string" && meta.cover) || (typeof meta.image === "string" && meta.image) || "",
    createdAt: n.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ needs, loggedIn: true });
}
