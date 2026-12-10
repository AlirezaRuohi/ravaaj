const TEST_CAMPAIGN_SLUG = "اپ-مدیریت-نوبت";

export function isTestCampaignSlug(slug: string): boolean {
  return slug.normalize("NFC") === TEST_CAMPAIGN_SLUG;
}

/** Exact list routes only. Never deindex product/detail or curated category paths. */
const INTERACTIVE_LIST_PATHS = new Set(["/products", "/needs", "/hamrahi", "/categories", "/ranking", "/weekly-discovery", "/blog"]);
const ALWAYS_NOINDEX = new Set(["/search", "/status"]);
const TRACKING_KEYS = new Set(["gclid", "dclid", "fbclid", "msclkid", "ref", "srsltid", "_rsc"]);

export function isNonContentQueryKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return normalized.startsWith("utm_") || TRACKING_KEYS.has(normalized);
}

export function shouldNoindexPublicUrl(pathname: string, keys: Iterable<string> = []): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (ALWAYS_NOINDEX.has(path)) return true;
  if (!INTERACTIVE_LIST_PATHS.has(path)) return false;
  // Current listing pagination is client/API state, not independent SSR pages.
  // Unknown parameters are also non-editorial variants; preserve tracking-only URLs.
  return Array.from(keys).some(key => !isNonContentQueryKey(key));
}

export function publicListingIndexMetadata(path: string, params?: Record<string, string | string[] | undefined>) {
  if (!shouldNoindexPublicUrl(path, Object.keys(params ?? {}))) return {};
  return {
    robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
    alternates: { canonical: path },
  };
}
