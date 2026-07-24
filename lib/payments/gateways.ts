import { prisma } from "@/lib/db/prisma";

export const PAYMENT_GATEWAY_PROVIDER_DEFINITIONS = {
  demo: {
    label: "درگاه داخلی رواج",
    brand: "ravaj",
    implemented: true,
    modes: ["sandbox"],
  },
  zarinpal: {
    label: "زرین‌پال",
    brand: "zarinpal",
    implemented: false,
    modes: ["sandbox", "live"],
  },
  idpay: {
    label: "آیدی‌پی",
    brand: "idpay",
    implemented: false,
    modes: ["sandbox", "live"],
  },
  nextpay: {
    label: "نکست‌پی",
    brand: "nextpay",
    implemented: false,
    modes: ["sandbox", "live"],
  },
  custom: {
    label: "درگاه سفارشی",
    brand: "custom",
    implemented: false,
    modes: ["sandbox", "live"],
  },
} as const;

export const PAYMENT_GATEWAY_PROVIDERS = Object.keys(
  PAYMENT_GATEWAY_PROVIDER_DEFINITIONS,
) as Array<keyof typeof PAYMENT_GATEWAY_PROVIDER_DEFINITIONS>;

export type PaymentGatewayProvider = (typeof PAYMENT_GATEWAY_PROVIDERS)[number];
export type PaymentGatewayMode = "sandbox" | "live";

export const IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS = PAYMENT_GATEWAY_PROVIDERS.filter(
  (provider) => PAYMENT_GATEWAY_PROVIDER_DEFINITIONS[provider].implemented,
);

export function getPaymentGatewayProviderDefinition(provider: string) {
  return PAYMENT_GATEWAY_PROVIDER_DEFINITIONS[
    provider as PaymentGatewayProvider
  ] ?? null;
}

export function gatewayProviderImplemented(provider: string) {
  return Boolean(getPaymentGatewayProviderDefinition(provider)?.implemented);
}

export function gatewayProviderSupportsMode(provider: string, mode: string) {
  const definition = getPaymentGatewayProviderDefinition(provider);
  return Boolean(
    definition
      && (definition.modes as readonly string[]).includes(mode),
  );
}

function publicGatewayBrand(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const brand = (metadata as Record<string, unknown>).brand;
  return typeof brand === "string" && brand.trim() ? brand.trim().slice(0, 40) : null;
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
    select: {
      key: true,
      displayName: true,
      provider: true,
      description: true,
      metadata: true,
    },
  });

  return rows
    .filter((row) => gatewayProviderImplemented(row.provider))
    .map((row) => ({
      key: row.key,
      displayName: row.displayName,
      description: row.description,
      brand: publicGatewayBrand(row.metadata),
    }));
}

export async function getAuthorizedPaymentGateway(key: string, userId: string) {
  const gateway = await prisma.paymentGateway.findUnique({
    where: { key },
    include: { access: { where: { userId }, select: { id: true } } },
  });
  if (!gateway || !gateway.active || !gatewayProviderImplemented(gateway.provider)) return null;
  if (!gatewayProviderSupportsMode(gateway.provider, gateway.mode)) return null;
  if (gateway.accessMode === "authenticated") return gateway;
  if (gateway.accessMode === "allowlist" && gateway.access.length > 0) return gateway;
  return null;
}
