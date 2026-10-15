import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse, getClientIp } from "@/lib/security/rate-limit";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { PAYMENT_CONTROL_ENTITY, PAYMENT_CONTROL_ID, makeTestHash, normalizePaymentControl, readPaymentControl, validCard, maskCard } from "@/lib/payments/phase71-control";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, {
  status, headers: { "Cache-Control": "private, no-store, max-age=0" },
});
async function admin() {
  const session = await getAdminSession();
  return session && hasPermission(session, "settings.manage") ? session : null;
}
function view(config: Awaited<ReturnType<typeof readPaymentControl>>) {
  return { manualReleaseEnabled: process.env.RAWAG_PLUS_V2_MANUAL_PAYMENTS_ENABLED === "true", version: config.version, demoEnabled: config.demoEnabled, manualEnabled: config.manualEnabled,
    cardNumberMasked: maskCard(config.cardNumber), cardholder: config.cardholder, bankName: config.bankName,
    testCodeConfigured: Boolean(config.testCodeHash), updatedAt: config.updatedAt,
    zarinpal: { enabled: false, implemented: false }, behpardakht: { enabled: false, implemented: false } };
}
export async function GET() {
  const session = await admin();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  return json({ ok: true, settings: view(await readPaymentControl()) });
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "BAD_ORIGIN" }, 403);
  const session = await admin();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const limit = await consumeRateLimit({ namespace: "phase71-payment-admin-config", identifier: session.adminId,
    limit: 12, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (raw.length > 1500) return json({ ok: false, code: "PAYLOAD_TOO_LARGE" }, 413);
  let input: Record<string, unknown>;
  try { input = JSON.parse(raw); } catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  if (!input || typeof input !== "object" || Array.isArray(input) ||
    !Number.isSafeInteger(input.expectedVersion) ||
    typeof input.demoEnabled !== "boolean" || typeof input.manualEnabled !== "boolean" ||
    typeof input.cardholder !== "string" || input.cardholder.length > 90 ||
    typeof input.bankName !== "string" || input.bankName.length > 90 ||
    typeof input.reason !== "string" || input.reason.trim().length < 8 || input.reason.length > 300 ||
    (input.cardNumber !== undefined && typeof input.cardNumber !== "string") ||
    (input.testCode !== undefined && typeof input.testCode !== "string"))
    return json({ ok: false, code: "INVALID_CONFIG" }, 400);
  if (input.cardNumber && !validCard(input.cardNumber)) return json({ ok: false, code: "INVALID_CARD" }, 400);
  if (input.testCode && (input.testCode.length < 12 || input.testCode.length > 128))
    return json({ ok: false, code: "WEAK_TEST_CODE" }, 400);
  const cardholder = input.cardholder.trim(), bankName = input.bankName.trim();
  const demoEnabled = input.demoEnabled === true, manualEnabled = input.manualEnabled === true;
  const testCode = typeof input.testCode === "string" ? input.testCode : "";
  const reason = (input.reason as string).trim();
  let updated;
  try {
    updated = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('rawag-phase71-payment-config'))`;
      const found = await tx.adminRecord.findUnique({ where: {
        entity_recordId: { entity: PAYMENT_CONTROL_ENTITY, recordId: PAYMENT_CONTROL_ID },
      } });
      const old = normalizePaymentControl(found?.data);
      if (old.version !== input.expectedVersion) throw new Error("STALE_CONFIG");
      const number = typeof input.cardNumber === "string" && input.cardNumber ? input.cardNumber : old.cardNumber;
      if (manualEnabled && (!validCard(number) || cardholder.length < 3 || bankName.length < 2))
        throw new Error("MANUAL_CARD_NOT_CONFIGURED");
      const hash = testCode ? makeTestHash(testCode) : old.testCodeHash;
      if (demoEnabled && !hash) throw new Error("TEST_CODE_REQUIRED");
      const next = { ...old, version: old.version + 1, demoEnabled, manualEnabled,
        cardNumber: number, cardholder, bankName, testCodeHash: hash, updatedAt: new Date().toISOString() };
      await tx.adminRecord.upsert({
        where: { entity_recordId: { entity: PAYMENT_CONTROL_ENTITY, recordId: PAYMENT_CONTROL_ID } },
        create: { entity: PAYMENT_CONTROL_ENTITY, recordId: PAYMENT_CONTROL_ID, data: next as Prisma.InputJsonValue },
        update: { data: next as Prisma.InputJsonValue },
      });
      await appendAdminAudit(tx, { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request) },
        { actionType: "payment_method_config_changed", targetEntity: PAYMENT_CONTROL_ENTITY, targetId: PAYMENT_CONTROL_ID,
          before: view(old), after: view(next), reason });
      return next;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    return json({ ok: false, code: error instanceof Error ? error.message : "CONFIG_FAILED" }, 409);
  }
  return json({ ok: true, settings: view(updated), message: "تنظیمات پرداخت ثبت شد. کد محرمانه نمایش داده نمی‌شود." });
}
