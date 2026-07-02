import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const TESTER = { entityType: "need", type: "tester" } as const;

// آیا کاربر فعلی برای تست این نیاز ثبت شده؟
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ active: false, loggedIn: false });
  const row = await prisma.entityInteraction.findFirst({ where: { userId, ...TESTER, slug } });
  return NextResponse.json({ active: Boolean(row), loggedIn: true });
}

// ثبت/لغو داوطلبی تست
export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای ثبت داوطلبی تست ابتدا وارد شو." }, { status: 401 });

  const existing = await prisma.entityInteraction.findFirst({ where: { userId, ...TESTER, slug } });
  if (existing) {
    await prisma.entityInteraction.delete({ where: { id: existing.id } });
    await prisma.need.update({ where: { slug }, data: { testersCount: { decrement: 1 } } }).catch(() => {});
    return NextResponse.json({ ok: true, active: false });
  }
  await prisma.entityInteraction.create({ data: { userId, ...TESTER, slug } });
  await prisma.need.update({ where: { slug }, data: { testersCount: { increment: 1 } } }).catch(() => {});
  return NextResponse.json({ ok: true, active: true });
}
