import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { listUserInteractions } from "@/lib/data/interactions";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ saved: [], supported: [], following: [], voted: [], reminders: [], loggedIn: false });
  }

  const grouped = await listUserInteractions(userId);

  const reminderRows = await prisma.launchReminder.findMany({
    where: { userId, status: { in: ["active", "retry", "processing"] } },
    select: { launchKey: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const reminderProducts = reminderRows.length
    ? await prisma.product.findMany({
        where: { slug: { in: reminderRows.map((row) => row.launchKey) } },
        select: { slug: true, title: true, tagline: true, coverImage: true, metadata: true },
      })
    : [];
  const productsBySlug = new Map(reminderProducts.map((product) => [product.slug, product]));
  const reminders = reminderRows.map((row) => {
    const product = productsBySlug.get(row.launchKey);
    const metadata = product?.metadata && typeof product.metadata === "object" && !Array.isArray(product.metadata)
      ? product.metadata as Record<string, unknown>
      : {};
    const rawLaunchAt = typeof metadata.launchAt === "string" ? metadata.launchAt : null;
    const launchAt = rawLaunchAt && Number.isFinite(new Date(rawLaunchAt).getTime()) ? rawLaunchAt : null;
    return {
      launchKey: row.launchKey,
      title: product?.title ?? row.launchKey,
      subtitle: product?.tagline ?? null,
      cover: product?.coverImage ?? null,
      href: `/products/${encodeURIComponent(row.launchKey)}`,
      launchAt,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  });

  return NextResponse.json({
    saved: grouped.save,
    supported: grouped.support,
    following: grouped.follow,
    voted: grouped.vote,
    reminders,
    loggedIn: true,
  });
}
