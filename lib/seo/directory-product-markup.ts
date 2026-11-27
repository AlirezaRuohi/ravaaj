// Directory listings are not offers from Ravaaj. Only emit Product for an
// explicit, unqualified physical-product price in a known currency.
type Listing = {
  kind?: string;
  officialUrl?: string;
  productInfo?: readonly { label: string; value: string }[];
};

export function declaredProductUrl(value?: string): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function directoryProductMarkup(product: Listing) {
  const officialUrl = declaredProductUrl(product.officialUrl);
  const info = product.productInfo ?? [];
  const prices = info.filter((row) => row.label.trim() === "قیمت");
  const hasPriceNote = info.some((row) => row.label.trim() === "توضیح قیمت" && row.value.trim());
  // Avoid inferring a currency, converting toman, interpreting "free plan",
  // or publishing a recurring/conditional price as a single purchase.
  const match = prices.length === 1 && !hasPriceNote
    ? /^(0|[1-9][0-9]{0,11})(?:\.([0-9]{1,2}))? (IRR|USD|EUR)$/.exec(prices[0].value.trim())
    : null;
  if ((product.kind === "physical" || product.kind === "hardware") && officialUrl && match) {
    const price = Number(match[1] + (match[2] ? "." + match[2] : ""));
    if (price > 0) {
      return {
        "@type": "Product" as const,
        offers: { "@type": "Offer" as const, price, priceCurrency: match[3], url: officialUrl },
      };
    }
  }
  // A Thing describes the listed entity without claiming eligibility for a
  // Google Product or SoftwareApplication rich result.
  return { "@type": "Thing" as const };
}
