import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workspace = await prisma.workspace.findFirst({ where: { slug: decodeSlug(slug), status: "active", OR: [{ type: "organization" }, { creatorProfile: { isNot: null } }, { products: { some: { status: { in: ["approved", "published"] } } } }, { campaigns: { some: { status: { in: ["approved", "published"] } } } }] }, select: { id: true, _count: { select: { followers: true } } } });
  if (!workspace) return NextResponse.json({ message: "سازنده پیدا نشد." }, { status: 404 });
  const userId = await getSessionUserId();
  const row = userId ? await prisma.workspaceFollower.findUnique({ where: { workspaceId_userId: { workspaceId: workspace.id, userId } } }) : null;
  return NextResponse.json({ active: Boolean(row), count: workspace._count.followers, loggedIn: Boolean(userId) });
}

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای دنبال‌کردن ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "maker-follow", identifier: userId, limit: 40, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const { slug } = await params;
  const workspace = await prisma.workspace.findFirst({ where: { slug: decodeSlug(slug), status: "active", OR: [{ type: "organization" }, { creatorProfile: { isNot: null } }, { products: { some: { status: { in: ["approved", "published"] } } } }, { campaigns: { some: { status: { in: ["approved", "published"] } } } }] }, select: { id: true } });
  if (!workspace) return NextResponse.json({ message: "سازنده پیدا نشد." }, { status: 404 });
  const owns = await prisma.workspaceMember.findFirst({ where: { workspaceId: workspace.id, userId, status: "active" }, select: { id: true } });
  if (owns) return NextResponse.json({ message: "حساب خودت را نمی‌توانی دنبال کنی." }, { status: 409 });
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.workspaceFollower.findUnique({ where: { workspaceId_userId: { workspaceId: workspace.id, userId } } });
    if (existing) await tx.workspaceFollower.delete({ where: { id: existing.id } });
    else await tx.workspaceFollower.create({ data: { workspaceId: workspace.id, userId } });
    const count = await tx.workspaceFollower.count({ where: { workspaceId: workspace.id } });
    await tx.analyticsEvent.create({ data: { workspaceId: workspace.id, actorUserId: userId, eventType: existing ? "CREATOR_UNFOLLOW" : "CREATOR_FOLLOW", entityType: "workspace", entityId: workspace.id, entitySlug: slug, source: "maker_profile" } });
    return { active: !existing, count };
  });
  return NextResponse.json({ ok: true, ...result });
}
