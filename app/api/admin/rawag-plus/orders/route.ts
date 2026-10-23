import { NextResponse } from "next/server";
import { PaymentMethod, PaymentPurpose, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
function addonInfo(v: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const x = (v as Record<string, unknown>).plusAddon;
  return x && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : {};
}
async function adminAllowed() {
  const admin = await getAdminSession();
  return admin && (hasPermission(admin, "payments.verify") || hasPermission(admin, "settings.manage")) ? admin : null;
}
export async function GET() {
  const admin = await adminAllowed();
  if (!admin) return json({ ok: false, message: "اجازه مشاهده پرونده‌های پرداخت را نداری." }, 403);
  const rows = await prisma.payment.findMany({
    where: { purpose: PaymentPurpose.plus_addon_purchase, method: PaymentMethod.manual_card_to_card },
    orderBy: { createdAt: "desc" }, take: 75,
    select: { id: true, title: true, orderCode: true, amount: true, status: true, createdAt: true,
      userId: true, billingWorkspaceId: true, metadata: true },
  });
  return json({ ok: true, orders: rows.map((x) => ({ ...x, metadata: undefined,
    createdAt: x.createdAt.toISOString(), addon: addonInfo(x.metadata) })) });
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "مبدأ درخواست معتبر نیست." }, 403);
  const admin = await adminAllowed();
  if (!admin) return json({ ok: false, message: "اجازه بررسی پرداخت را نداری." }, 403);
  const limiter = await consumeRateLimit({ namespace: "plus-addon-admin-review", identifier: admin.adminId, limit: 60, windowSeconds: 600 });
  if (!limiter.allowed) return rateLimitResponse(limiter.retryAfter);
  const body = await request.json().catch(() => null) as { id?: string; action?: string; reason?: string } | null;
  const id = body?.id?.trim() ?? "";
  const action = body?.action;
  const reason = body?.reason?.trim().slice(0, 500) ?? "";
  if (!id || !["approve", "reject", "fulfill"].includes(action ?? "") || (action === "reject" && reason.length < 8))
    return json({ ok: false, message: "عملیات یا علت رد معتبر نیست. برای رد حداقل ۸ نویسه دلیل لازم است." }, 400);
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1::int FROM pg_advisory_xact_lock(hashtext(${"plus-addon-review:" + id}))`;
      const order = await tx.payment.findFirst({
        where: { id, purpose: PaymentPurpose.plus_addon_purchase, method: PaymentMethod.manual_card_to_card },
      });
      if (!order) return { error: "سفارش پیدا نشد." };
      const details = addonInfo(order.metadata);
      if (!details.addonId || !details.receiptMediaId) return { error: "رسید معتبر برای این سفارش ثبت نشده است." };
      if (action === "fulfill" && (order.status !== PaymentStatus.success || details.fulfillmentStatus === "completed"))
        return { error: "تکمیل خدمت فقط پس از تأیید پرداخت و یک بار مجاز است." };
      if (action !== "fulfill" && order.status !== PaymentStatus.pending_gateway)
        return { error: "فقط سفارش در انتظار بررسی قابل تأیید یا رد است." };
      const timestamp = new Date().toISOString();
      const metadata = order.metadata && typeof order.metadata === "object" && !Array.isArray(order.metadata)
        ? order.metadata as Prisma.JsonObject : {};
      const updatedDetail = {
        ...details,
        receiptStatus: action === "reject" ? "rejected" : "approved",
        fulfillmentStatus: action === "fulfill" ? "completed" : action === "reject" ? "cancelled" : "pending_fulfillment",
        reviewedAt: action !== "fulfill" ? timestamp : (details.reviewedAt ?? null),
        fulfilledAt: action === "fulfill" ? timestamp : (details.fulfilledAt ?? null),
        reviewReason: reason || null,
      };
      const next = await tx.payment.update({
        where: { id: order.id },
        data: {
          status: action === "approve" ? PaymentStatus.success : action === "reject" ? PaymentStatus.failed : order.status,
          verifiedAt: action === "approve" ? new Date() : order.verifiedAt,
          failedAt: action === "reject" ? new Date() : order.failedAt,
          metadata: { ...metadata, plusAddon: updatedDetail },
        },
      });
      await appendAdminAudit(tx, {
        actorAdminId: admin.adminId, actorEmail: admin.email, ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      }, { actionType: "rawag_plus_addon_" + action, targetEntity: "payments", targetId: id,
        before: { status: order.status, addon: details },
        after: { status: next.status, addon: updatedDetail },
        reason: reason || undefined });
      return { id, status: next.status, addon: updatedDetail };
    });
    if ("error" in result) return json({ ok: false, message: result.error }, 409);
    return json({ ok: true, order: result });
  } catch (error) {
    console.error("[plus-addon-admin-review]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, message: "ثبت نتیجه بررسی ناموفق بود." }, 503);
  }
}
