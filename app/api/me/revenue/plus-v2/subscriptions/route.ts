import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { PlusV2BillingError, schedulePlusV2Cancellation } from "@/lib/revenue/plus-v2-billing";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  try {
    const rows = await prisma.plusV2Subscription.findMany({
      where: { ownerUserId: userId },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: {
        id: true, planKey: true, workspaceId: true, status: true,
        billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true,
        cancelAtPeriodEnd: true, accessSource: true, createdAt: true,
        sourcePayment: { select: {
          orderCode: true, status: true, amount: true, currency: true,
          verifiedAt: true, refundedAt: true, mock: true, method: true, purpose: true,
          gatewayRef: true, metadata: true, gateway: { select: { active: true, provider: true, mode: true } },
        } },
      },
    });
    const subscriptions = rows.map(({ sourcePayment, ...row }) => ({
      ...row,
      sourcePayment: sourcePayment ? {
        orderCode: sourcePayment.orderCode, status: sourcePayment.status,
        amount: sourcePayment.amount, currency: sourcePayment.currency,
        verifiedAt: sourcePayment.verifiedAt, refundedAt: sourcePayment.refundedAt,
        providerVerified: !sourcePayment.mock && sourcePayment.purpose === "subscription_payment"
          && sourcePayment.status === "success" && Boolean(sourcePayment.verifiedAt)
          && !sourcePayment.refundedAt && (
            (sourcePayment.method === "gateway" && Boolean(sourcePayment.gatewayRef)
              && sourcePayment.gateway?.active === true && sourcePayment.gateway.mode === "live"
              && sourcePayment.gateway.provider !== "demo") ||
            (sourcePayment.method === "manual_card_to_card" && Boolean(sourcePayment.gatewayRef?.startsWith("MANUAL-"))
              && sourcePayment.metadata !== null && typeof sourcePayment.metadata === "object"
              && !Array.isArray(sourcePayment.metadata)
              && (sourcePayment.metadata as Record<string, unknown>).phase71 === true
              && (sourcePayment.metadata as Record<string, unknown>).reviewStatus === "approved"
              && typeof (sourcePayment.metadata as Record<string, unknown>).reviewedByAdminId === "string"
              && sourcePayment.gatewayRef === `MANUAL-${String((sourcePayment.metadata as Record<string, unknown>).bankReference ?? "")}`)
          ),
      } : null,
    }));
    return json({ ok: true, saleReady: false, subscriptions,
      message: "دوره‌های اشتراک خودت؛ فروش و تمدید خودکار در این نسخه فعال نیست." });
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PLUS_V2_SCHEMA_PENDING" }, 503);
    throw error;
  }
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  }
  const limited = await authenticatedWriteRateLimit("plus-v2-cancel", userId, { limit: 8, windowSeconds: 3600 });
  if (limited) return limited;
  const body: unknown = await request.json().catch(() => null);
  const subscriptionId = body && typeof body === "object" && "subscriptionId" in body
    && typeof body.subscriptionId === "string" ? body.subscriptionId.trim() : "";
  if (!subscriptionId || subscriptionId.length > 120) return json({ ok: false, code: "INVALID_SUBSCRIPTION_ID" }, 400);
  try {
    const result = await schedulePlusV2Cancellation({ subscriptionId, actorUserId: userId });
    return json({ ok: true, ...result, message: "تمدید این اشتراک غیرفعال شد؛ دسترسی تا پایان دوره باقی می‌ماند." });
  } catch (error) {
    if (error instanceof PlusV2BillingError) {
      return json({ ok: false, code: error.code }, error.code === "SUBSCRIPTION_NOT_OWNED" ? 404 : 409);
    }
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PLUS_V2_SCHEMA_PENDING" }, 503);
    throw error;
  }
}
