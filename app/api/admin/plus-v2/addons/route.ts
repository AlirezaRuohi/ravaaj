import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { isAddonCode } from "@/lib/revenue/plus-v2-addon-policy";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const access = async () => { const admin = await getAdminSession(); return admin && hasPermission(admin, "settings.manage") ? admin : null; };
export async function GET() {
  const admin = await access();
  if (!admin) return json({ ok: false, code: "FORBIDDEN" }, 403);
  try {
    return json({ ok: true, prices: await prisma.plusV2AddonPrice.findMany({
      orderBy: [{ code: "asc" }, { termMonths: "asc" }, { units: "asc" }], take: 250,
    }) });
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "MIGRATION_PENDING" }, 503);
    return json({ ok: false, code: "INTERNAL_ERROR" }, 500);
  }
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const admin = await access();
  if (!admin) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const limit = await consumeRateLimit({ namespace: "plus-v2-addon-admin", identifier: admin.adminId, limit: 30, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 2000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try { const parsed = JSON.parse(raw); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error(); body = parsed; }
  catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  const code = body.code, termMonths = body.termMonths, units = body.units, amount = body.amount, active = body.active;
  if (!isAddonCode(code) || ![1,3,6,12].includes(termMonths as number)
    || !Number.isSafeInteger(units) || (units as number) < 1 || (units as number) > 2048
    || !Number.isSafeInteger(amount) || (amount as number) < 1 || (amount as number) > 2_147_483_647
    || typeof active !== "boolean") return json({ ok: false, code: "INVALID_PRICE_INPUT" }, 400);
  try {
    const row = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`addon-price:${code}:${termMonths}:${units}`}))`;
      const where = { code_termMonths_units: { code, termMonths: termMonths as number, units: units as number } };
      const previous = await tx.plusV2AddonPrice.findUnique({ where });
      const nextVersion = (previous?.priceVersion ?? 0) + 1;
      if (nextVersion > 2_147_483_647) throw Error("version exhausted");
      const updated = await tx.plusV2AddonPrice.upsert({
        where, create: { code, termMonths: termMonths as number, units: units as number,
          amount: amount as number, active, approvedAt: active ? new Date() : null,
          approvedByAdminId: active ? admin.adminId : null, priceVersion: nextVersion },
        update: { amount: amount as number, active, approvedAt: active ? new Date() : null,
          approvedByAdminId: active ? admin.adminId : null, priceVersion: nextVersion },
      });
      await appendAdminAudit(tx, { actorAdminId: admin.adminId, actorEmail: admin.email,
        ipAddress: undefined, userAgent: request.headers.get("user-agent") || undefined }, {
        actionType: "plus_v2_addon_price", targetEntity: "plus_v2_addon_prices",
        targetId: `${code}:${termMonths}:${units}`,
        before: previous ? { priceVersion: previous.priceVersion, amount: previous.amount, active: previous.active } : null,
        after: { priceVersion: nextVersion, amount, active },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return json({ ok: true, price: row });
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "MIGRATION_PENDING" }, 503);
    console.error("[plus-v2-addons-admin]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, code: "ADMIN_WRITE_FAILED" }, 500);
  }
}
