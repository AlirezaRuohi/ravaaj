import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { plusAddonCanAcceptOrder } from "@/lib/revenue/plus-addon-card-config";
import {
  ADDON_CONTROL_ENTITY, PLUS_ADDON_CHECKOUT_READY, normalizeAddonControls, readPlusPublicAddonStates, validAddonId
} from "@/lib/revenue/plus-public-addon-controls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  id: z.string().min(1).max(90),
  visible: z.boolean(),
  enabled: z.boolean(),
  expectedUpdatedAt: z.string().datetime().nullable(),
  deliveryReady: z.boolean().optional(),
  orderable: z.boolean().optional(),
  reason: z.string().trim().max(500).optional(),
}).strict();

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function authorized() {
  const session = await getAdminSession();
  return session && hasPermission(session, "settings.manage") ? session : null;
}

export async function GET() {
  const admin = await authorized();
  if (!admin) return json({ ok: false, message: "اجازه مدیریت خدمات را نداری." }, 403);
  try {
    const [states, rows] = await Promise.all([
      readPlusPublicAddonStates(),
      prisma.adminRecord.findMany({
        where: { entity: ADDON_CONTROL_ENTITY },
        select: { recordId: true, updatedAt: true },
      }),
    ]);
    const versions = Object.fromEntries(rows.map((row) => [row.recordId, row.updatedAt.toISOString()]));
    return json({ ok: true, services: PLUS_ADDONS.map((addon) => ({
      id: addon.id, title: addon.title, category: addon.category,
      ...states[addon.id], saleConfigReady: plusAddonCanAcceptOrder(addon.id), updatedAt: versions[addon.id] ?? null,
    })) });
  } catch (error) {
    console.error("[plus-public-addons GET]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, message: "خواندن وضعیت خدمات ممکن نیست." }, 503);
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "درخواست از مبدا نامعتبر است." }, 403);
  const admin = await authorized();
  if (!admin) return json({ ok: false, message: "اجازه مدیریت خدمات را نداری." }, 403);
  const limited = await consumeRateLimit({
    namespace: "rawag-plus-addon-controls", identifier: admin.adminId, limit: 40, windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json({ ok: false, message: "فرمت درخواست معتبر نیست." }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 1000)
    return json({ ok: false, message: "درخواست بیش از حد بزرگ است." }, 413);
  let decoded: unknown;
  try { decoded = JSON.parse(raw); }
  catch { return json({ ok: false, message: "JSON نامعتبر است." }, 400); }
  const parsed = patchSchema.safeParse(decoded);
  if (!parsed.success || !validAddonId(parsed.data?.id ?? ""))
    return json({ ok: false, message: "تنظیم خدمت معتبر نیست." }, 400);
  const input = parsed.data;
  if (input.orderable === true && (!PLUS_ADDON_CHECKOUT_READY || !input.enabled || !input.deliveryReady || !plusAddonCanAcceptOrder(input.id))) return json({ ok: false, code: "CHECKOUT_NOT_READY", message: "ابتدا وضعیت فعال و آماده ارائه و همچنین مبلغ و کارت مقصد معتبر را تنظیم کن." }, 409);
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1::int AS "locked" FROM pg_advisory_xact_lock(hashtext(${`plus-addon-control:${input.id}`}))`;
      const existing = await tx.adminRecord.findUnique({
        where: { entity_recordId: { entity: ADDON_CONTROL_ENTITY, recordId: input.id } },
      });
      const version = existing?.updatedAt.toISOString() ?? null;
      if (version !== input.expectedUpdatedAt) return null;
      const before = normalizeAddonControls(existing?.data);
      const currentState = normalizeAddonControls({
        visible: input.visible,
        enabled: input.enabled,
        deliveryReady: input.deliveryReady ?? before.deliveryReady,
        orderable: input.orderable ?? before.orderable,
      });
      const changed = Object.keys(currentState).some((key) =>
        currentState[key as keyof typeof currentState] !== before[key as keyof typeof before]
      );
      if (changed && (input.reason?.length ?? 0) < 8) return { error: "REASON_REQUIRED" as const };
      const saved = await tx.adminRecord.upsert({
        where: { entity_recordId: { entity: ADDON_CONTROL_ENTITY, recordId: input.id } },
        create: { entity: ADDON_CONTROL_ENTITY, recordId: input.id, data: currentState, status: currentState.visible ? (currentState.enabled ? "active" : "inactive") : "hidden" },
        update: { data: currentState, status: currentState.visible ? (currentState.enabled ? "active" : "inactive") : "hidden" },
      });
      await appendAdminAudit(tx, {
        actorAdminId: admin.adminId, actorEmail: admin.email,
        ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
      }, {
        actionType: "rawag_plus_public_addon_control_update",
        targetEntity: ADDON_CONTROL_ENTITY, targetId: input.id,
        before, after: currentState, reason: input.reason,
      });
      return { ...currentState, updatedAt: saved.updatedAt.toISOString() };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 12000 });
    if (!updated) return json({ ok: false, code: "STALE_VERSION", message: "این خدمت توسط مدیر دیگری تغییر کرده؛ صفحه را تازه‌سازی کن." }, 409);
    if ("error" in updated) return json({ ok: false, code: "REASON_REQUIRED", message: "دلیل تغییر باید حداقل ۸ کاراکتر باشد." }, 400);
    return json({ ok: true, service: { id: input.id, ...updated } });
  } catch (error) {
    console.error("[plus-public-addons PATCH]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, message: "ذخیره تنظیمات خدمات ناموفق بود." }, 503);
  }
}
