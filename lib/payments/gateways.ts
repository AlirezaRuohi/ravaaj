import { prisma } from "@/lib/db/prisma";
import { readPaymentControl } from "./phase71-control";
import { canAcceptCampaignPayment } from "@/lib/campaign-finance";
import { campaignPaymentsOnPublishEnabled } from "@/lib/campaign-publication";

export const PAYMENT_GATEWAY_PROVIDER_DEFINITIONS = {
  demo: {
    label: "درگاه داخلی رواج",
    brand: "ravaj",
    implemented: true,
    modes: ["sandbox"],
  },
  behpardakht: {
    label: "به‌پرداخت ملت",
    brand: "behpardakht",
    implemented: false,
    modes: ["sandbox", "live"],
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

type CampaignGatewayContext = {
  lifecycleStatus: string;
  paymentEnabled: boolean;
  endAt: Date | null;
  metadata: unknown;
};

type GatewayModeLike = { mode: string };

/**
 * Sandbox gateways are allowed to exercise the complete checkout lifecycle
 * while a creator settlement account is pending. Live gateways and wallet
 * money remain fail-closed until the campaign itself is payment-enabled and
 * the creator settlement account is verified.
 */
export function campaignGatewayCanProcess(
  gateway: GatewayModeLike,
  campaign: CampaignGatewayContext,
  settlementVerified: boolean,
) {
  const lifecycle = canAcceptCampaignPayment({
    lifecycleStatus: campaign.lifecycleStatus,
    paymentEnabled: true,
    endAt: campaign.endAt,
  });
  if (!lifecycle.ok) return false;

  if (gateway.mode === "sandbox") {
    return campaignPaymentsOnPublishEnabled(campaign.metadata);
  }

  return campaign.paymentEnabled && settlementVerified;
}

export function campaignWalletCanProcess(
  campaign: CampaignGatewayContext,
  settlementVerified: boolean,
) {
  if (!settlementVerified) return false;
  return canAcceptCampaignPayment({
    lifecycleStatus: campaign.lifecycleStatus,
    paymentEnabled: campaign.paymentEnabled,
    endAt: campaign.endAt,
  }).ok;
}

function publicGatewayBrand(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const brand = (metadata as Record<string, unknown>).brand;
  return typeof brand === "string" && brand.trim() ? brand.trim().slice(0, 40) : null;
}

export async function listAvailablePaymentGateways(
  userId: string | null,
  options: {
    campaign?: CampaignGatewayContext;
    settlementVerified?: boolean;
  } = {},
) {
  const rows = await prisma.paymentGateway.findMany({
    where: {
      active: true,
      ...(userId
        ? {
            OR: [
              { accessMode: "authenticated" },
              { accessMode: "allowlist", access: { some: { userId } } },
            ],
          }
        : { accessMode: "authenticated" }),
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      key: true,
      displayName: true,
      provider: true,
      mode: true,
      description: true,
      metadata: true,
    },
  });

  const paymentControl = await readPaymentControl();
  return rows
    .filter((row) => row.provider !== "demo" || (paymentControl.demoEnabled && Boolean(paymentControl.testCodeHash)))
    .filter((row) => gatewayProviderImplemented(row.provider))
    .filter((row) => gatewayProviderSupportsMode(row.provider, row.mode))
    .filter((row) => !options.campaign || campaignGatewayCanProcess(
      row,
      options.campaign,
      Boolean(options.settlementVerified),
    ))
    .map((row) => ({
      key: row.key,
      displayName: row.displayName,
      description: row.description,
      brand: publicGatewayBrand(row.metadata),
      mode: row.mode as PaymentGatewayMode,
    }));
}

export async function getAuthorizedPaymentGateway(key: string, userId: string) {
  const gateway = await prisma.paymentGateway.findUnique({
    where: { key },
    include: { access: { where: { userId }, select: { id: true } } },
  });
  if (!gateway || !gateway.active || !gatewayProviderImplemented(gateway.provider)) return null;
  if (gateway.provider === "demo") {
    const control = await readPaymentControl();
    if (!control.demoEnabled || !control.testCodeHash) return null;
  }
  if (!gatewayProviderSupportsMode(gateway.provider, gateway.mode)) return null;
  if (gateway.accessMode === "authenticated") return gateway;
  if (gateway.accessMode === "allowlist" && gateway.access.length > 0) return gateway;
  return null;
}
