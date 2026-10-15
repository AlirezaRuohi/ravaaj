import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { PaymentMethod, PaymentPurpose, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { resolveRevenueWorkspaceMembership, assertRevenueFinanceRole } from "@/lib/revenue/revenue-center";
import { isPaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";
import { isPlusV2TermMonths } from "@/lib/revenue/plus-v2-billing-policy";
import { manualDeadline, publicPaymentMethods, readPaymentControl, testCodeMatches, maskCard } from "@/lib/payments/phase71-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (value: unknown, status = 200) => NextResponse.json(value, {
  status, headers: { "Cache-Control": "private, no-store" },
});
type Start = { planKey?: unknown; termMonths?: unknown; workspaceId?: unknown; method?: unknown; testCode?: unknown };
function metadata(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const config = await readPaymentControl();
  const rows = await prisma.payment.findMany({
    where: { userId, purpose: PaymentPurpose.subscription_payment,
      method: { in: [PaymentMethod.manual_card_to_card, PaymentMethod.mock_gateway] } },
    orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, orderCode: true, amount: true, currency: true, method: true, mock: true,
      status: true, createdAt: true, verifiedAt: true, metadata: true },
  });
  return json({ ok: true, methods: publicPaymentMethods(config),
    card: publicPaymentMethods(config).manual.enabled
      ? { number: config.cardNumber, holder: config.cardholder, bank: config.bankName } : null,
    requests: rows.filter(p => metadata(p.metadata).phase71 === true).map(p => {
      const m = metadata(p.metadata);
      const expiresAt = manualDeadline(p.createdAt);
      return { id: p.id, orderCode: p.orderCode, amount: p.amount, currency: p.currency, method: p.method,
        status: p.status, mock: p.mock, planKey: m.planKey, termMonths: m.termMonths,
        expiresAt: expiresAt.toISOString(), expired: p.method === PaymentMethod.manual_card_to_card
          && m.reviewStatus === "awaiting_receipt" && Date.now() > expiresAt.getTime(),
        receiptSubmitted: Boolean(m.receiptPath), reviewStatus: m.reviewStatus || "awaiting_receipt",
        cardSnapshot: p.status === "pending_gateway" && Date.now() <= expiresAt.getTime() ? m.cardSnapshot : null,
        bank: config.manualEnabled && p.method === PaymentMethod.manual_card_to_card
          ? { card: maskCard(config.cardNumber) } : null };
    }) });
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "BAD_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limit = await consumeRateLimit({ namespace: "phase71-payment-start", identifier: userId,
    limit: 8, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "CONTENT_TYPE" }, 415);
  const input = await request.json().catch(() => null) as Start | null;
  const planKey = typeof input?.planKey === "string" ? input.planKey : "", termMonths = input?.termMonths;
  if (!isPaidPlusV2PlanKey(planKey) || !isPlusV2TermMonths(termMonths) ||
      (input?.method !== "manual" && input?.method !== "demo"))
    return json({ ok: false, code: "INVALID_ORDER" }, 400);
  const config = await readPaymentControl();
  if (input.method === "manual" && (process.env.RAWAG_PLUS_V2_MANUAL_PAYMENTS_ENABLED !== "true" || !config.manualEnabled || !config.cardNumber))
    return json({ ok: false, code: "METHOD_DISABLED" }, 409);
  if (input.method === "manual" && !privateBlobCommandOptions())
    return json({ ok: false, code: "PRIVATE_RECEIPTS_NOT_READY" }, 503);
  if (input.method === "demo") {
    if (!config.demoEnabled || !testCodeMatches(config.testCodeHash, String(input.testCode ?? "")))
      return json({ ok: false, code: "INVALID_TEST_CODE" }, 403);
  }
  const workspaceId = typeof input.workspaceId === "string" && input.workspaceId.length < 100
    ? input.workspaceId : null;
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, planKey === "discover" ? null : workspaceId);
    assertRevenueFinanceRole(membership.role);
    const price = await prisma.plusV2Price.findUnique({
      where: { planKey_termMonths: { planKey, termMonths } },
    });
    if (!price || !price.active || !price.approvedAt || price.amount <= 0 || price.currency !== "IRT")
      return json({ ok: false, code: "PRICE_NOT_APPROVED" }, 409);
    const mock = input.method === "demo";
    if (!mock) {
      const previous = await prisma.payment.findMany({ where: {
        userId, billingWorkspaceId: membership.workspace.id,
        method: PaymentMethod.manual_card_to_card, purpose: PaymentPurpose.subscription_payment,
        status: PaymentStatus.pending_gateway,
      }, select: { createdAt: true, metadata: true }, orderBy: { createdAt: "desc" }, take: 10 });
      if (previous.some(row => { const data = metadata(row.metadata);
        return data.phase71 === true && (data.reviewStatus === "pending_admin" ||
          (data.reviewStatus === "awaiting_receipt" && Date.now() < manualDeadline(row.createdAt).getTime()));
      })) return json({ ok: false, code: "PENDING_MANUAL_ORDER",
        message: "ابتدا سفارش کارت به کارت قبلی را تکمیل یا تعیین تکلیف کن." }, 409);
    }
    const order = await prisma.payment.create({ data: {
      orderCode: `R71-${crypto.randomBytes(12).toString("hex").toUpperCase()}`,
      title: `رواج پلاس — ${planKey} — ${termMonths} ماه`,
      amount: price.amount, currency: "IRT", userId, billingWorkspaceId: membership.workspace.id,
      purpose: PaymentPurpose.subscription_payment,
      method: mock ? PaymentMethod.mock_gateway : PaymentMethod.manual_card_to_card,
      status: mock ? PaymentStatus.created : PaymentStatus.pending_gateway, mock,
      idempotencyKey: crypto.randomUUID(),
      metadata: {
        phase71: true, version: 1, reviewStatus: mock ? "simulated" : "awaiting_receipt",
        planKey, termMonths, amount: price.amount, priceVersion: price.priceVersion,
        ownerUserId: userId, billingWorkspaceId: membership.workspace.id,
        cardLast4: mock ? null : config.cardNumber.slice(-4),
        cardSnapshot: mock ? null : { number: config.cardNumber, holder: config.cardholder, bank: config.bankName },
        plusV2Quote: { planKey, termMonths, ownerUserId: userId,
          workspaceId: planKey === "discover" ? null : membership.workspace.id,
          billingWorkspaceId: membership.workspace.id, amount: price.amount,
          currency: "IRT", priceVersion: price.priceVersion },
      },
    } });
    return json({ ok: true, method: input.method, paymentId: order.id, orderCode: order.orderCode,
      amount: order.amount, currency: order.currency,
      expiresAt: mock ? null : manualDeadline(order.createdAt).toISOString(),
      simulated: mock, realPaymentVerified: false,
      card: mock ? null : { number: config.cardNumber, holder: config.cardholder, bank: config.bankName },
      message: mock ? "کد تست معتبر بود. پرداخت فقط شبیه‌سازی شد و هیچ دسترسی پولی ایجاد نشد."
        : "۱۵ دقیقه برای واریز و بارگذاری رسید فرصت داری؛ رسید باید توسط مدیر با گردش حساب تطبیق داده شود." }, 201);
  } catch {
    return json({ ok: false, code: "ORDER_UNAVAILABLE" }, 409);
  }
}
