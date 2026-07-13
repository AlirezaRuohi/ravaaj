import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const DEFAULTS = { productUpdates: true, weeklyDigest: true, launchStatus: true, emailAlerts: false, twoFactor: false, publicProfile: true };
type Settings = typeof DEFAULTS;

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ settings: DEFAULTS, loggedIn: false });
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { notificationSettings: true } });
  const saved = (u?.notificationSettings ?? {}) as Partial<Settings>;
  return NextResponse.json({ settings: { ...DEFAULTS, ...saved }, loggedIn: true });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("notification-settings", userId, { limit: 30 });
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as Partial<Settings>;
  const next: Settings = {
    productUpdates: Boolean(body.productUpdates),
    weeklyDigest: Boolean(body.weeklyDigest),
    launchStatus: Boolean(body.launchStatus),
    emailAlerts: Boolean(body.emailAlerts),
    twoFactor: Boolean(body.twoFactor),
    publicProfile: Boolean(body.publicProfile),
  };
  await prisma.user.update({ where: { id: userId }, data: { notificationSettings: next } });
  return NextResponse.json({ ok: true, settings: next });
}
