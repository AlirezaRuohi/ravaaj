import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import { SERVICE_ORDER_ENTITY, SERVICE_ORDER_PRODUCT_REQUIRED, getServiceOrderAddon, readServiceOrderData, type ServiceOrderData } from "@/lib/revenue/plus-service-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  workspaceId: z.string().min(1).max(120).optional(),
  serviceId: z.string().min(1).max(90),
  description: z.string().trim().max(2500).default(""),
  productId: z.string().trim().min(1).max(160).optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  referenceUrl: z.union([z.string().trim().url().max(500).refine((v) => /^https?:\/\//i.test(v)), z.literal("")]).optional(),
  requestKey: z.string().uuid(),
}).strict();

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function membershipFor(userId: string, workspaceId?: string | null) {
  const membership = workspaceId ? await getWorkspaceMembership(userId, workspaceId) : await getActiveWorkspaceForUser(userId);
  return membership?.status === "active" && membership.workspace.status === "active" ? membership : null;
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const membership = await membershipFor(userId, new URL(request.url).searchParams.get("workspaceId"));
  if (!membership) return json({ ok: false, message: "به فضای کاری انتخاب شده دسترسی نداری." }, 403);
  try {
    const rows = await prisma.adminRecord.findMany({
      where: { entity: SERVICE_ORDER_ENTITY, data: { path: ["workspaceId"], equals: membership.workspace.id } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
    return json({ ok: true, workspaceId: membership.workspace.id, orders: rows.flatMap((row) => {
      const data = readServiceOrderData(row.data);
      return data ? [{ id: row.id, ...data }] : [];
    }) });
  } catch {
    return json({ ok: false, message: "خواندن درخواست‌های خدمات ممکن نیست." }, 503);
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "مبدا درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "برای ثبت درخواست ابتدا وارد حساب شو." }, 401);
  const limit = await consumeRateLimit({ namespace: "plus-service-request", identifier: userId, limit: 12, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, message: "فرمت نامعتبر است." }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 6000) return json({ ok: false, message: "درخواست بیش از حد بزرگ است." }, 413);
  let decoded: unknown;
  try { decoded = JSON.parse(raw); } catch { return json({ ok: false, message: "اطلاعات معتبر نیست." }, 400); }
  const parsed = bodySchema.safeParse(decoded);
  if (!parsed.success) return json({ ok: false, message: "جزئیات درخواست ناقص یا نامعتبر است." }, 400);
  const input = parsed.data;
  const membership = await membershipFor(userId, input.workspaceId);
  if (!membership) return json({ ok: false, message: "مجوز ثبت درخواست برای این فضای کاری را نداری." }, 403);
  const addon = getServiceOrderAddon(input.serviceId);
  if (!addon) return json({ ok: false, message: "خدمت انتخاب شده معتبر نیست." }, 400);
  if (SERVICE_ORDER_PRODUCT_REQUIRED.has(addon.id) && !input.productId)
    return json({ok:false,message:"برای این خدمت محصول منتشرشده را انتخاب کن."},400);
  try {
    const product = input.productId ? await prisma.product.findUnique({
      where:{id:input.productId},
      select:{id:true,title:true,status:true,ownerWorkspaceId:true,creatorId:true,createdByUserId:true},
    }) : null;
    if (input.productId && (!product || product.status !== "published" ||
      !(product.ownerWorkspaceId === membership.workspace.id ||
        (membership.workspace.type === "personal" && !product.ownerWorkspaceId &&
         (product.creatorId === userId || product.createdByUserId === userId)))))
      return json({ok:false,message:"این محصول منتشرشده متعلق به فضای کاری انتخاب‌شده نیست."},403);
    const states = await readPlusPublicAddonStates();
    if (!states[addon.id]?.visible || !states[addon.id]?.enabled)
      return json({ ok: false, message: "ثبت درخواست این خدمت فعلاً فعال نیست." }, 409);
    const recordId = crypto.createHash("sha256").update(`${membership.workspace.id}:${userId}:${input.requestKey}`).digest("hex");
    const existing = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: SERVICE_ORDER_ENTITY, recordId } } });
    if (existing) {
      const saved = readServiceOrderData(existing.data);
      if (!saved || saved.serviceId !== addon.id || saved.description !== input.description || (saved.productId??null)!==(input.productId??null) || saved.quantity !== input.quantity || saved.referenceUrl !== (input.referenceUrl || null))
        return json({ ok: false, message: "شناسه تکراری برای درخواست متفاوت استفاده شده است." }, 409);
      return json({ ok: true, order: { id: existing.id, ...saved }, repeated: true });
    }
    const now = new Date().toISOString();
    const data: ServiceOrderData = {
      serviceId: addon.id, serviceTitle: addon.title, workspaceId: membership.workspace.id,
      createdByUserId: userId, description: input.description, productId:product?.id??null, productTitle:product?.title??null, quantity: input.quantity,
      pricingMode: states[addon.id].pricingMode, unitPriceToman: states[addon.id].unitPriceToman,
      referenceUrl: input.referenceUrl || null, status: "submitted", adminNote: null,
      requestedAt: now, updatedAt: now,
    };
    const created = await prisma.adminRecord.create({ data: {
      entity: SERVICE_ORDER_ENTITY, recordId, status: data.status, data: data as unknown as Prisma.InputJsonValue,
    } }).catch(async (error: unknown) => {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      return prisma.adminRecord.findUniqueOrThrow({ where: { entity_recordId: { entity: SERVICE_ORDER_ENTITY, recordId } } });
    });
    const saved = readServiceOrderData(created.data);
    if (!saved || saved.serviceId !== addon.id || saved.description !== input.description || (saved.productId??null)!==(input.productId??null) || saved.quantity !== input.quantity || saved.referenceUrl !== (input.referenceUrl || null))
      return json({ ok: false, message: "درخواست تکراری با اطلاعات متفاوت است." }, 409);
    return json({ ok: true, order: { id: created.id, ...saved } }, 201);
  } catch {
    return json({ ok: false, message: "ثبت درخواست در حال حاضر ممکن نیست." }, 503);
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "مبدا درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const payload = await request.json().catch(() => null) as { id?: unknown; workspaceId?: unknown } | null;
  if (!payload || typeof payload.id !== "string" || payload.id.length > 100 || typeof payload.workspaceId !== "string")
    return json({ ok: false, message: "درخواست نامعتبر است." }, 400);
  const membership = await membershipFor(userId, payload.workspaceId);
  if (!membership) return json({ ok: false, message: "به این فضای کاری دسترسی نداری." }, 403);
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`service-order:${payload.id}`}))`;
      const existing = await tx.adminRecord.findFirst({ where: { id: payload.id as string, entity: SERVICE_ORDER_ENTITY } });
      const before = readServiceOrderData(existing?.data);
      if (!existing || !before || before.workspaceId !== membership.workspace.id || before.createdByUserId !== userId)
        return { error: "not_found" } as const;
      if (before.status !== "submitted") return { error: "locked" } as const;
      const after = { ...before, status: "cancelled", updatedAt: new Date().toISOString() } as const;
      await tx.adminRecord.update({ where: { id: existing.id }, data: { status: after.status, data: after as unknown as Prisma.InputJsonValue } });
      return { order: { id: existing.id, ...after } } as const;
    });
    if ("error" in updated) return json({ ok: false, message: updated.error === "locked" ? "این درخواست وارد فرایند رسیدگی شده و امکان لغو مستقیم ندارد." : "درخواست پیدا نشد." }, updated.error === "locked" ? 409 : 404);
    return json({ ok: true, order: updated.order });
  } catch {
    return json({ ok: false, message: "لغو درخواست ممکن نشد." }, 503);
  }
}
