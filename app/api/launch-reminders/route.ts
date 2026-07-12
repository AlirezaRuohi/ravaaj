import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { validatePhone } from "@/lib/auth/phone";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

// لانچ‌هایی که کاربرِ لاگین‌شده یادآوری‌شان را فعال کرده — برای بازگرداندن وضعیت پس از رفرش.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ keys: [] });

  const rows = await prisma.adminRecord.findMany({
    where: { entity: "launchReminders", data: { path: ["userId"], equals: user.id } },
    select: { data: true },
  });
  const keys = rows
    .map((r) => ((r.data ?? {}) as { launchKey?: string }).launchKey)
    .filter((k): k is string => Boolean(k));

  return NextResponse.json({ keys: Array.from(new Set(keys)) });
}

export async function POST(req: Request) {
  const limit = await consumeRateLimit({
    namespace: "launch-reminder",
    identifier: getClientIp(req),
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const body = (await req.json().catch(() => ({}))) as { launchKey?: string; phone?: string };
  const launchKey = String(body.launchKey ?? "").slice(0, 160).trim();
  if (!launchKey) {
    return NextResponse.json({ message: "لانچ نامعتبر است." }, { status: 400 });
  }

  const user = await getCurrentUser();
  let phone = user?.phone ?? "";

  if (!user || !phone) {
    const result = validatePhone(body.phone);
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: 400 });
    }
    phone = result.phone;
  }

  const duplicate = await prisma.adminRecord.findFirst({
    where: {
      entity: "launchReminders",
      AND: [
        { data: { path: ["launchKey"], equals: launchKey } },
        user
          ? { data: { path: ["userId"], equals: user.id } }
          : { data: { path: ["phone"], equals: phone } },
      ],
    },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json({ ok: true, alreadyRegistered: true, loggedIn: Boolean(user), message: "این یادآوری قبلاً برایت فعال شده است." });
  }

  const id = `LR-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  await prisma.adminRecord.create({
    data: {
      entity: "launchReminders",
      recordId: id,
      status: "active",
      data: {
        id,
        title: `یادآوری لانچ ${launchKey}`,
        launchKey,
        phone,
        userId: user?.id ?? null,
        status: "active",
        createdAt: new Date().toISOString(),
      },
    },
  });

  return NextResponse.json({
    ok: true,
    loggedIn: Boolean(user),
    message: user ? "یادآوری لانچ برای حساب تو فعال شد." : "شماره‌ات ثبت شد؛ موقع لانچ خبرت می‌کنیم.",
  });
}

// حذف یادآوری لانچ کاربر (از داشبورد)
export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

  const launchKey = String(new URL(req.url).searchParams.get("launchKey") ?? "").trim();
  if (!launchKey) return NextResponse.json({ message: "لانچ نامعتبر است." }, { status: 400 });

  await prisma.adminRecord.deleteMany({
    where: {
      entity: "launchReminders",
      AND: [
        { data: { path: ["userId"], equals: user.id } },
        { data: { path: ["launchKey"], equals: launchKey } },
      ],
    },
  });
  return NextResponse.json({ ok: true });
}
