import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { SERVICE_ORDER_ENTITY, SERVICE_ORDER_STATUSES, mayTransitionServiceOrder, readServiceOrderData } from "@/lib/revenue/plus-service-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
async function authorized() {
  const admin = await getAdminSession();
  return admin && hasPermission(admin, "settings.manage") ? admin : null;
}
export async function GET(request: Request) {
  const admin = await authorized();
  if (!admin) return json({ ok: false, message: "دسترسی مدیریت خدمات را نداری." }, 403);
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const cursor = params.get("cursor");
  if (status && !SERVICE_ORDER_STATUSES.includes(status as typeof SERVICE_ORDER_STATUSES[number]))
    return json({ ok: false, message: "وضعیت نامعتبر است." }, 400);
  try {
    const rows = await prisma.adminRecord.findMany({
      where: { entity: SERVICE_ORDER_ENTITY, ...(status ? { status } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    return json({ ok: true, orders: rows.slice(0, 50).flatMap((row) => {
      const data = readServiceOrderData(row.data);
      return data ? [{ id: row.id, ...data }] : [];
    }), nextCursor: rows.length > 50 ? rows[49].id : null });
  } catch {
    return json({ ok: false, message: "خواندن درخواست‌ها ممکن نیست." }, 503);
  }
}
const patchSchema = z.object({
  id: z.string().min(1).max(100),
  status: z.enum(SERVICE_ORDER_STATUSES),
  adminNote: z.string().trim().max(1000),
  expectedUpdatedAt: z.string().datetime(),
}).strict();
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "مبدا درخواست معتبر نیست." }, 403);
  const admin = await authorized();
  if (!admin) return json({ ok: false, message: "دسترسی مدیریت خدمات را نداری." }, 403);
  const limited = await consumeRateLimit({ namespace: "plus-service-orders-admin", identifier: admin.adminId, limit: 60, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, message: "فرمت نامعتبر است." }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 2400) return json({ ok: false, message: "داده بیش از حد بزرگ است." }, 413);
  let decoded: unknown;
  try { decoded = JSON.parse(raw); } catch { return json({ ok: false, message: "JSON نامعتبر است." }, 400); }
  const parsed = patchSchema.safeParse(decoded);
  if (!parsed.success) return json({ ok: false, message: "اطلاعات نامعتبر است." }, 400);
  const input = parsed.data;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`service-order:${input.id}`}))`;
      const existing = await tx.adminRecord.findFirst({ where: { id: input.id, entity: SERVICE_ORDER_ENTITY } });
      const before = readServiceOrderData(existing?.data);
      if (!existing || !before) return { error: "not_found" } as const;
      if (before.updatedAt !== input.expectedUpdatedAt) return { error: "stale" } as const;
      if (!mayTransitionServiceOrder(before.status, input.status)) return { error: "transition" } as const;
      const after = { ...before, status: input.status, adminNote: input.adminNote || null, updatedAt: new Date().toISOString() };
      await tx.adminRecord.update({ where: { id: existing.id }, data: { status: after.status, data: after as Prisma.InputJsonValue } });
      await appendAdminAudit(tx, {
        actorAdminId: admin.adminId, actorEmail: admin.email,
        ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
      }, {
        actionType: "rawag_plus_service_order_status_update",
        targetEntity: SERVICE_ORDER_ENTITY, targetId: existing.id,
        before: { status: before.status, note: before.adminNote },
        after: { status: after.status, note: after.adminNote },
        reason: "رسیدگی به درخواست خدمت",
      });
      return { order: { id: existing.id, ...after } } as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 12000 });
    if ("error" in updated) return json({ ok: false, message: updated.error === "stale" ? "درخواست توسط مدیر دیگری تغییر کرده؛ تازه سازی کن." : updated.error === "transition" ? "تغییر وضعیت مجاز نیست." : "درخواست پیدا نشد." }, updated.error === "not_found" ? 404 : 409);
    return json({ ok: true, order: updated.order });
  } catch {
    return json({ ok: false, message: "ذخیره وضعیت ممکن نیست." }, 503);
  }
}
