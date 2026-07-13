import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { resolveShortcuts, sanitizeShortcuts } from "@/lib/dashboard/shortcuts";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ loggedIn: false, shortcuts: [] });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { dashboardShortcuts: true } });
  return NextResponse.json({ loggedIn: true, shortcuts: resolveShortcuts(user?.dashboardShortcuts) });
}

export async function POST(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("dashboard-shortcuts", userId, { limit: 30 });
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const shortcuts = sanitizeShortcuts(body?.shortcuts);
  if (shortcuts.length === 0) {
    return NextResponse.json({ error: "حداقل یک بخش انتخاب کن." }, { status: 400 });
  }
  await prisma.user.update({ where: { id: userId }, data: { dashboardShortcuts: shortcuts } });
  return NextResponse.json({ shortcuts });
}
