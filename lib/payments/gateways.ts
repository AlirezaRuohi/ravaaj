import { prisma } from "@/lib/db/prisma";

export const PAYMENT_GATEWAY_PROVIDERS = ["demo", "zarinpal", "idpay", "nextpay", "custom"] as const;
export type PaymentGatewayProvider = (typeof PAYMENT_GATEWAY_PROVIDERS)[number];

export function gatewayProviderImplemented(provider: string) {
  return provider === "demo";
}

export async function listAvailablePaymentGateways(userId: string) {
  const rows = await prisma.paymentGateway.findMany({
    where: {
      active: true,
      OR: [
        { accessMode: "authenticated" },
        { accessMode: "allowlist", access: { some: { userId } } },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, key: true, displayName: true, provider: true, mode: true, description: true, metadata: true },
  });
  return rows.filter((row) => gatewayProviderImplemented(row.provider));
}

export async function getAuthorizedPaymentGateway(key: string, userId: string) {
  const gateway = await prisma.paymentGateway.findUnique({
    where: { key },
    include: { access: { where: { userId }, select: { id: true } } },
  });
  if (!gateway || !gateway.active || !gatewayProviderImplemented(gateway.provider)) return null;
  if (gateway.accessMode === "authenticated") return gateway;
  if (gateway.accessMode === "allowlist" && gateway.access.length > 0) return gateway;
  return null;
}

