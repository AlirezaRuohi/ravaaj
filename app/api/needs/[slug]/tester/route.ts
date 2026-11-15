import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { publicEntityExists } from "@/lib/data/interactions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
const TESTER = { entityType: "need", type: "tester" } as const;

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  if (!(await publicEntityExists("need", slug))) return NextResponse.json({ message: "نیاز عمومی پیدا نشد." }, { status: 404 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ active: false, loggedIn: false });
  const row = await prisma.entityInteraction.findUnique({ where: { userId_entityType_slug_type: { userId, ...TESTER, slug } } });
  return NextResponse.json({ active: Boolean(row), loggedIn: true });
}

export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  if (!(await publicEntityExists("need", slug))) return NextResponse.json({ message: "نیاز عمومی پیدا نشد." }, { status: 404 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای ثبت داوطلبی تست ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-tester", identifier: userId, limit: 30, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.entityInteraction.findUnique({ where: { userId_entityType_slug_type: { userId, ...TESTER, slug } } });
    if (existing) await tx.entityInteraction.delete({ where: { id: existing.id } });
    else await tx.entityInteraction.create({ data: { userId, ...TESTER, slug } });
    const count = await tx.entityInteraction.count({ where: { ...TESTER, slug } });
    await tx.need.updateMany({ where: { slug }, data: { testersCount: count } });
    return { active: !existing, count };
  });

  return NextResponse.json({ ok: true, ...result });

  });
}
