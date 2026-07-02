import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

// ثبتِ ایمیلِ خبرنامه در AdminRecord (با جلوگیری از ثبتِ تکراری).
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string };
  const email = String(body.email ?? "").slice(0, 160).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ message: "ایمیل معتبر وارد کن." }, { status: 400 });
  }

  const rows = await prisma.adminRecord.findMany({ where: { entity: "newsletter" } });
  const exists = rows.some((r) => ((r.data ?? {}) as { email?: string }).email === email);
  if (!exists) {
    const id = `NL-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    await prisma.adminRecord.create({
      data: { entity: "newsletter", recordId: id, status: "active", data: { id, email, status: "active", createdAt: new Date().toISOString() } },
    });
  }

  return NextResponse.json({ ok: true });
}
