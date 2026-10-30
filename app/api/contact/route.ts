import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { sendContactNotification } from "@/lib/communications/email";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const limit = await consumeRateLimit({
    namespace: "contact",
    identifier: getClientIp(req),
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const bodyResult = await readBoundedJsonObject(req, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!isValidTextInput(name, { min: 2, max: 120 })
    || !isValidTextInput(contact, { min: 3, max: 160 })
    || (subject && !isValidTextInput(subject, { max: 60 }))
    || !isValidTextInput(message, { min: 5, max: 4000, multiline: true })) {
    return NextResponse.json({ message: "نام، راه ارتباطی، موضوع یا متن پیام معتبر نیست یا از حد مجاز بیشتر است." }, { status: 400 });
  }

  const user = await getCurrentUser();
  const id = `CT-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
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
