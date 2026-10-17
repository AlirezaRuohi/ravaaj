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
import {
  ADDON_CONTROL_ENTITY, normalizeAddonControls, readPlusPublicAddonStates, validAddonId
} from "@/lib/revenue/plus-public-addon-controls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  id: z.string().min(1).max(90),
  visible: z.boolean(),
  enabled: z.boolean(),
  standaloneSaleEnabled: z.boolean().optional(),
  fulfillmentReady: z.boolean().optional(),
  pricingMode: z.enum(["quote", "fixed", "monthly"]),
  unitPriceToman: z.number().int().min(1000).max(1_000_000_000).nullable(),
  expectedUpdatedAt: z.string().datetime().nullable(),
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
      ...states[addon.id], updatedAt: versions[addon.id] ?? null,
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
  if (input.pricingMode !== "quote" && input.unitPriceToman === null)
    return json({ ok: false, message: "برای قیمت قطعی یا ماهانه، مبلغ معتبر لازم است." }, 400);
  const currentState = { visible: input.visible, enabled: input.enabled, standaloneSaleEnabled: input.standaloneSaleEnabled === true, fulfillmentReady: input.fulfillmentReady === true, pricingMode: input.pricingMode, unitPriceToman: input.pricingMode === "quote" ? null : input.unitPriceToman };
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plus-addon-control:${input.id}`}))`;
      const existing = await tx.adminRecord.findUnique({
        where: { entity_recordId: { entity: ADDON_CONTROL_ENTITY, recordId: input.id } },
      });
      const version = existing?.updatedAt.toISOString() ?? null;
      if (version !== input.expectedUpdatedAt) return null;
      const before = normalizeAddonControls(existing?.data);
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
        before, after: currentState, reason: "ویرایش وضعیت فعال بودن یا نمایش عمومی خدمت در پنل مدیریت",
      });
      return { ...currentState, updatedAt: saved.updatedAt.toISOString() };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 12000 });
    if (!updated) return json({ ok: false, code: "STALE_VERSION", message: "این خدمت توسط مدیر دیگری تغییر کرده؛ صفحه را تازه‌سازی کن." }, 409);
    return json({ ok: true, service: { id: input.id, ...updated } });
  } catch (error) {
    console.error("[plus-public-addons PATCH]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, message: "ذخیره تنظیمات خدمات ناموفق بود." }, 503);
  }
}
