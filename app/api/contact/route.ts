import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { sendContactNotification } from "@/lib/communications/email";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL?.trim()) {
    return NextResponse.json(
      { message: "ثبت درخواست موقتاً در دسترس نیست. لطفاً کمی بعد دوباره تلاش کن." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limit = await consumeRateLimit({
    namespace: "contact",
    identifier: getClientIp(req),
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    contact?: string;
    subject?: string;
    message?: string;
  };
  const name = String(body.name ?? "").slice(0, 120).trim();
  const contact = String(body.contact ?? "").slice(0, 160).trim();
  const subject = String(body.subject ?? "").slice(0, 60).trim();
  const message = String(body.message ?? "").slice(0, 4000).trim();

  if (!name || !contact || !message) {
    return NextResponse.json({ message: "نام، راه ارتباطی و پیام لازم است." }, { status: 400 });
  }

  const user = await getCurrentUser();
  const id = `CT-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  try {
    await prisma.contactMessage.create({
      data: {
        id,
        name,
        contact,
        subject: subject || "—",
        message,
        userId: user?.id ?? null,
        status: "new",
        riskLevel: "low",
      },
    });
  } catch (error) {
    console.error("Contact request persistence failed", error);
    return NextResponse.json(
      { message: "ثبت درخواست انجام نشد. لطفاً کمی بعد دوباره تلاش کن." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  await sendContactNotification({
    trackingId: id,
    name,
    contact,
    subject: subject || "بدون موضوع",
    message,
  }).catch((error) => console.error("Contact notification failed", error));

  return NextResponse.json({
    ok: true,
    trackingId: id,
    message: `پیام شما ثبت شد. کد پیگیری: ${id}`,
  });
}
