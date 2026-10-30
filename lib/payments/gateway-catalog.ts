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
