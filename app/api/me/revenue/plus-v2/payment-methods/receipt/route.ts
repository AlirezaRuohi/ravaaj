import crypto from "node:crypto";
import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
import { manualReceiptAllowed } from "@/lib/payments/phase71-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
function safeImage(bytes: Uint8Array, type: string) {
  if (type === "image/png") return bytes.length > 8 &&
    bytes.slice(0, 8).every((b, i) => b === [137,80,78,71,13,10,26,10][i]);
  if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/webp") return bytes.length > 12 &&
    new TextDecoder().decode(bytes.slice(0,4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8,12)) === "WEBP";
  return false;
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "BAD_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limit = await consumeRateLimit({ namespace: "phase71-receipt", identifier: userId,
    limit: 6, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 2_200_000) return json({ ok: false, code: "FILE_TOO_LARGE" }, 413);
  if (!request.headers.get("content-type")?.includes("multipart/form-data")) return json({ ok: false, code: "CONTENT_TYPE" }, 415);
  const form = await request.formData().catch(() => null);
  const paymentId = form?.get("paymentId");
  const receipt = form?.get("receipt");
  const reference = form?.get("reference");
  if (typeof paymentId !== "string" || paymentId.length > 120 ||
    !(receipt instanceof File) || receipt.size < 100 || receipt.size > 2_000_000 ||
    typeof reference !== "string" || reference.trim().length < 4 || reference.length > 80)
    return json({ ok: false, code: "INVALID_RECEIPT" }, 400);
  const payment = await prisma.payment.findFirst({ where: {
    id: paymentId, userId, method: "manual_card_to_card", purpose: "subscription_payment",
    status: "pending_gateway",
  }, select: { id: true, createdAt: true, metadata: true, status: true } });
  const previous = object(payment?.metadata);
  if (!payment || previous.phase71 !== true || previous.reviewStatus !== "awaiting_receipt" ||
    !manualReceiptAllowed(payment.createdAt, new Date(), payment.status))
    return json({ ok: false, code: "RECEIPT_WINDOW_CLOSED" }, 409);
  const bytes = new Uint8Array(await receipt.arrayBuffer());
  if (!safeImage(bytes, receipt.type)) return json({ ok: false, code: "INVALID_IMAGE" }, 415);
  const auth = privateBlobCommandOptions();
  if (!auth) return json({ ok: false, code: "PRIVATE_STORAGE_NOT_CONFIGURED" }, 503);
  const extension = receipt.type === "image/png" ? "png" : receipt.type === "image/jpeg" ? "jpg" : "webp";
  const pathname = `phase71/receipts/${crypto.randomUUID()}.${extension}`;
  let stored: string;
  try {
    const blob = await put(pathname, Buffer.from(bytes), {
      access: "private", contentType: receipt.type, cacheControlMaxAge: 60, ...auth,
    });
    stored = blob.pathname;
  } catch {
    return json({ ok: false, code: "RECEIPT_STORAGE_FAILED" }, 503);
  }
  const update = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT "id" FROM "payments" WHERE "id" = ${paymentId} FOR UPDATE`;
    const current = await tx.payment.findUnique({ where: { id: paymentId } });
    const currentMeta = object(current?.metadata);
    if (!current || current.userId !== userId ||
      !manualReceiptAllowed(current.createdAt, new Date(), current.status) ||
      currentMeta.reviewStatus !== "awaiting_receipt") return false;
    await tx.payment.update({ where: { id: paymentId }, data: {
      metadata: { ...currentMeta, receiptPath: stored, receiptMime: receipt.type,
        receiptReference: reference.trim(), reviewStatus: "pending_admin",
        submittedAt: new Date().toISOString() } as Prisma.InputJsonValue,
    } });
    return true;
  });
  if (!update) return json({ ok: false, code: "RECEIPT_WINDOW_CLOSED" }, 409);
  return json({ ok: true, reviewStatus: "pending_admin",
    message: "رسید ثبت شد و منتظر بررسی ادمین است. تأیید صرفاً پس از تطبیق واریز با گردش حساب انجام می‌شود." });
}
