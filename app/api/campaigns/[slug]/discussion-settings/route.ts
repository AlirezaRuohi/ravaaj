import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { closed?: boolean };
  const updated = await prisma.campaign.updateMany({ where: { slug: decodeSlug(slug), creatorId: userId }, data: { discussionsClosed: Boolean(body.closed) } });
  if (!updated.count) return NextResponse.json({ error: "همراهی پیدا نشد یا دسترسی نداری." }, { status: 404 });
  return NextResponse.json({ ok: true, closed: Boolean(body.closed) });
}
