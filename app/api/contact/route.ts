import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// ثبتِ پیامِ تماس در AdminRecord (مثلِ بقیه‌ی موجودیت‌های عملیاتی) تا در پنل ادمین دیده شود.
export async function POST(req: Request) {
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
  await prisma.adminRecord.create({
    data: {
      entity: "contactMessages",
      recordId: id,
      status: "new",
      data: { id, name, contact, subject: subject || "—", message, userId: user?.id ?? null, status: "new", createdAt: new Date().toISOString() },
    },
  });

  return NextResponse.json({ ok: true });
}
