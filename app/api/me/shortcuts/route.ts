import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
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
  const bodyResult = await readBoundedJsonObject(req, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const shortcuts = sanitizeShortcuts(body.shortcuts);
  if (shortcuts.length === 0) {
    return NextResponse.json({ error: "حداقل یک بخش انتخاب کن." }, { status: 400 });
  }
  await prisma.user.update({ where: { id: userId }, data: { dashboardShortcuts: shortcuts } });
  return NextResponse.json({ shortcuts });
}
