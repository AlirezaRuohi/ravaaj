import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";
import { GrowthV2Error, growthV2Enabled, adminGrowthQueue, reviewGrowthService, deliverFollowerCampaign } from "@/lib/revenue/plus-v2-growth";
import { GROWTH_CAPACITY_ENTITY, isGrowthSlotKind, normalizeGrowthSlotCapacity, readGrowthSlotCapacities } from "@/lib/revenue/plus-v2-growth-capacity";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const admin = async () => { const a = await getAdminSession(); return a && hasPermission(a, "settings.manage") ? a : null; };
function errorResponse(e: unknown) {
  if (e instanceof GrowthV2Error) return json({ ok: false, code: e.code, message: e.message }, e.httpStatus);
  if (isDatabaseSchemaDriftError(e)) return json({ ok: false, code: "PHASE4_MIGRATION_PENDING" }, 503);
  console.error("[plus-v2-growth-admin]", e instanceof Error ? e.name : "unknown");
  return json({ ok: false, code: "INTERNAL_ERROR" }, 500);
}
export async function GET() {
  const session = await admin();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  try {
    const capacities = await readGrowthSlotCapacities();
    if (!growthV2Enabled()) return json({ ok: true, enabled: false, queue: [], capacities });
    return json({ ok: true, enabled: true, queue: await adminGrowthQueue(), capacities });
  }
  catch (error) { return errorResponse(error); }
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const session = await admin();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const limited = await consumeRateLimit({ namespace: "plus-v2-growth-admin", identifier: session.adminId, limit: 70, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 6000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try { const parsed = JSON.parse(raw); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error(); body = parsed; }
  catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  const action = body.action;
  if (action === "capacity") {
    if (!isGrowthSlotKind(body.kind) || typeof body.slots !== "number" || !Number.isSafeInteger(body.slots)
      || body.slots < 0 || body.slots > 100
      || !(body.expectedUpdatedAt === null || (typeof body.expectedUpdatedAt === "string"
        && Number.isFinite(Date.parse(body.expectedUpdatedAt)))))
      return json({ ok: false, code: "INVALID_CAPACITY" }, 400);
    const kind = body.kind;
    const slots = body.slots;
    try {
      const result = await prisma.$transaction(async tx => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-v2-growth-capacity:${kind}`}))`;
        const row = await tx.adminRecord.findUnique({
          where: { entity_recordId: { entity: GROWTH_CAPACITY_ENTITY, recordId: kind } },
        });
        const previousVersion = row?.updatedAt.toISOString() ?? null;
        if (previousVersion !== body.expectedUpdatedAt)
          throw new GrowthV2Error("STALE_CAPACITY", "ظرفیت توسط مدیر دیگری تغییر کرده؛ داده‌ها را تازه‌سازی کن.", 409);
        const saved = await tx.adminRecord.upsert({
          where: { entity_recordId: { entity: GROWTH_CAPACITY_ENTITY, recordId: kind } },
          create: { entity: GROWTH_CAPACITY_ENTITY, recordId: kind, status: slots > 0 ? "active" : "disabled", data: { slots } },
          update: { status: slots > 0 ? "active" : "disabled", data: { slots } },
        });
        await appendAdminAudit(tx, { actorAdminId: session.adminId, actorEmail: session.email,
          ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") || undefined }, {
          actionType: "plus_v2_growth_capacity_update", targetEntity: GROWTH_CAPACITY_ENTITY,
          targetId: kind, before: { slots: normalizeGrowthSlotCapacity(row?.data) },
          after: { slots }, reason: "مدیریت ظرفیت خدمات رشد",
        });
        return { kind, slots, updatedAt: saved.updatedAt.toISOString() };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 10000 });
      return json({ ok: true, result });
    } catch (error) { return errorResponse(error); }
  }
  if (!["reject", "approve", "schedule", "complete", "deliver"].includes(String(action)))
    return json({ ok: false, code: "INVALID_ACTION" }, 400);
  try {
    const result = action === "deliver"
      ? await deliverFollowerCampaign({ requestId: String(body.requestId ?? ""), actorAdminId: session.adminId })
      : await reviewGrowthService({
        requestId: String(body.requestId ?? ""), action: action as "reject" | "approve" | "schedule" | "complete",
        actorAdminId: session.adminId, startAt: body.startAt, proofUrl: body.proofUrl, note: body.note,
      });
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await appendAdminAudit(tx, { actorAdminId: session.adminId, actorEmail: session.email,
        ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") || undefined }, {
        actionType: "plus_v2_growth_service", targetEntity: "plus_v2_growth_requests",
        targetId: String(body.requestId ?? ""), after: { action },
      });
    });
    return json({ ok: true, result });
  } catch (error) { return errorResponse(error); }
}
