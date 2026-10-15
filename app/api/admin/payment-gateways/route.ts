import crypto from "crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import {
  PAYMENT_GATEWAY_PROVIDERS,
  gatewayProviderImplemented,
  gatewayProviderSupportsMode,
  getPaymentGatewayProviderDefinition,
} from "@/lib/payments/gateways";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isSameOriginMutation } from "@/lib/http/same-origin";

export const dynamic = "force-dynamic";

type GatewayInput = {
  id?: unknown;
  key?: unknown;
  displayName?: unknown;
  provider?: unknown;
  mode?: unknown;
  description?: unknown;
  active?: unknown;
  accessMode?: unknown;
  sortOrder?: unknown;
  allowedUserIds?: unknown;
};

function clean(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function parseInput(body: GatewayInput) {
  const key = clean(body.key, 40).toLowerCase();
  const displayName = clean(body.displayName, 100);
  const provider = clean(body.provider, 30).toLowerCase();
  const requestedMode = clean(body.mode, 20) === "live" ? "live" : "sandbox";
  const mode = requestedMode;
  const accessMode = clean(body.accessMode, 30) === "authenticated" ? "authenticated" : "allowlist";
  const active = body.active === true;
  const allowedUserIds = Array.isArray(body.allowedUserIds)
    ? [...new Set(body.allowedUserIds.map((value) => clean(value, 80)).filter(Boolean))].slice(0, 1000)
    : [];
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(key)) return { error: "کلید درگاه باید ۳ تا ۴۰ نویسه انگلیسی، عدد یا خط تیره باشد." } as const;
  if (displayName.length < 3) return { error: "نام نمایشی درگاه را کامل وارد کن." } as const;
  if (!PAYMENT_GATEWAY_PROVIDERS.includes(provider as (typeof PAYMENT_GATEWAY_PROVIDERS)[number])) return { error: "Provider درگاه پشتیبانی نمی‌شود." } as const;
  if (!gatewayProviderSupportsMode(provider, mode)) return { error: "حالت انتخاب‌شده برای این Provider پشتیبانی نمی‌شود." } as const;
  if (active && !gatewayProviderImplemented(provider)) return { error: "Adapter این Provider هنوز پیاده‌سازی نشده و نمی‌تواند فعال شود." } as const;
  if (active && accessMode === "allowlist" && allowedUserIds.length === 0) return { error: "برای درگاه محدود، حداقل یک کاربر مجاز انتخاب کن." } as const;
  return { data: { key, displayName, provider, mode, description: clean(body.description, 500) || null, active, accessMode, sortOrder: Math.max(0, Math.min(10_000, Number(body.sortOrder) || 0)), allowedUserIds } } as const;
}

async function allAllowedUsersExist(userIds: string[]) {
  if (!userIds.length) return true;
  const count = await prisma.user.count({ where: { id: { in: userIds } } });
  return count === userIds.length;
}

async function requireSettingsAdmin() {
  const session = await getAdminSession();
  if (!session || !hasPermission(session, "settings.manage")) return null;
  return session;
}

function auditContext(request: Request, session: NonNullable<Awaited<ReturnType<typeof requireSettingsAdmin>>>) {
  return { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined };
}

export async function GET(request: Request) {
  const session = await requireSettingsAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی تنظیم درگاه را نداری." }, { status: 403 });
  const query = clean(new URL(request.url).searchParams.get("q"), 120);
  const userWhere: Prisma.UserWhereInput = {
    status: "active",
    ...(query ? { OR: [
      { id: { contains: query, mode: "insensitive" } },
      { name: { contains: query, mode: "insensitive" } },
      { phone: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
    ] } : {}),
  };
  const [gateways, users] = await Promise.all([
    prisma.paymentGateway.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { access: { include: { user: { select: { id: true, name: true, phone: true, email: true } } } }, _count: { select: { payments: true } } },
    }),
    prisma.user.findMany({ where: userWhere, orderBy: { updatedAt: "desc" }, take: query ? 80 : 40, select: { id: true, name: true, phone: true, email: true } }),
  ]);
  return NextResponse.json({ gateways: gateways.map((gateway) => ({ ...gateway, allowedUsers: gateway.access.map((entry) => entry.user), access: undefined })), users }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست از مبدا نامعتبر است." }, { status: 403 });
  const session = await requireSettingsAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی تنظیم درگاه را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-payment-gateways", identifier: session.adminId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const parsed = parseInput(await request.json().catch(() => ({})) as GatewayInput);
  if ("error" in parsed) return NextResponse.json({ message: parsed.error }, { status: 400 });
  if (!(await allAllowedUsersExist(parsed.data.allowedUserIds))) return NextResponse.json({ message: "یک یا چند کاربر انتخاب‌شده معتبر نیستند." }, { status: 400 });
  try {
    const gateway = await prisma.$transaction(async (tx) => {
      const created = await tx.paymentGateway.create({ data: { key: parsed.data.key, displayName: parsed.data.displayName, provider: parsed.data.provider, mode: parsed.data.mode, description: parsed.data.description, active: parsed.data.active, accessMode: parsed.data.accessMode, sortOrder: parsed.data.sortOrder, metadata: {
          adapterReady: gatewayProviderImplemented(parsed.data.provider),
          providerLabel: getPaymentGatewayProviderDefinition(parsed.data.provider)?.label ?? parsed.data.provider,
          brand: getPaymentGatewayProviderDefinition(parsed.data.provider)?.brand ?? parsed.data.provider,
        } } });
      if (parsed.data.allowedUserIds.length) await tx.paymentGatewayAccess.createMany({ data: parsed.data.allowedUserIds.map((userId) => ({ id: `PGA-${crypto.randomUUID()}`, gatewayId: created.id, userId })), skipDuplicates: true });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await writeAdminAudit(auditContext(request, session), { actionType: "payment_gateway_create", targetEntity: "paymentGateways", targetId: gateway.id, after: { ...parsed.data, allowedUserIds: parsed.data.allowedUserIds } });
    return NextResponse.json({ ok: true, gateway }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ message: "این کلید درگاه قبلاً ثبت شده است." }, { status: 409 });
    throw error;
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست از مبدا نامعتبر است." }, { status: 403 });
  const session = await requireSettingsAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی تنظیم درگاه را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-payment-gateways", identifier: session.adminId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await request.json().catch(() => ({})) as GatewayInput;
  const id = clean(body.id, 100);
  if (!id) return NextResponse.json({ message: "شناسه درگاه لازم است." }, { status: 400 });
  const parsed = parseInput(body);
  if ("error" in parsed) return NextResponse.json({ message: parsed.error }, { status: 400 });
  if (!(await allAllowedUsersExist(parsed.data.allowedUserIds))) return NextResponse.json({ message: "یک یا چند کاربر انتخاب‌شده معتبر نیستند." }, { status: 400 });
  const before = await prisma.paymentGateway.findUnique({ where: { id }, include: { access: { select: { userId: true } } } });
  if (!before) return NextResponse.json({ message: "درگاه پیدا نشد." }, { status: 404 });
  let gateway;
  try {
    gateway = await prisma.$transaction(async (tx) => {
      const updated = await tx.paymentGateway.update({ where: { id }, data: { key: parsed.data.key, displayName: parsed.data.displayName, provider: parsed.data.provider, mode: parsed.data.mode, description: parsed.data.description, active: parsed.data.active, accessMode: parsed.data.accessMode, sortOrder: parsed.data.sortOrder, metadata: {
          adapterReady: gatewayProviderImplemented(parsed.data.provider),
          providerLabel: getPaymentGatewayProviderDefinition(parsed.data.provider)?.label ?? parsed.data.provider,
          brand: getPaymentGatewayProviderDefinition(parsed.data.provider)?.brand ?? parsed.data.provider,
        } } });
      await tx.paymentGatewayAccess.deleteMany({ where: { gatewayId: id } });
      if (parsed.data.allowedUserIds.length) await tx.paymentGatewayAccess.createMany({ data: parsed.data.allowedUserIds.map((userId) => ({ id: `PGA-${crypto.randomUUID()}`, gatewayId: id, userId })), skipDuplicates: true });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ message: "این کلید درگاه قبلاً ثبت شده است." }, { status: 409 });
    throw error;
  }
  await writeAdminAudit(auditContext(request, session), { actionType: "payment_gateway_update", targetEntity: "paymentGateways", targetId: id, before: { ...before, access: before.access.map((entry) => entry.userId) }, after: parsed.data });
  return NextResponse.json({ ok: true, gateway });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست از مبدا نامعتبر است." }, { status: 403 });
  const session = await requireSettingsAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی تنظیم درگاه را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-payment-gateways", identifier: session.adminId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const id = clean(new URL(request.url).searchParams.get("id"), 100);
  const gateway = await prisma.paymentGateway.findUnique({ where: { id }, include: { _count: { select: { payments: true } } } });
  if (!gateway) return NextResponse.json({ message: "درگاه پیدا نشد." }, { status: 404 });
  if (gateway._count.payments > 0) {
    await prisma.paymentGateway.update({ where: { id }, data: { active: false } });
  } else {
    await prisma.paymentGateway.delete({ where: { id } });
  }
  await writeAdminAudit(auditContext(request, session), { actionType: "payment_gateway_delete", targetEntity: "paymentGateways", targetId: id, before: gateway, after: { deleted: gateway._count.payments === 0, active: false } });
  return NextResponse.json({ ok: true, disabled: gateway._count.payments > 0 });
}
