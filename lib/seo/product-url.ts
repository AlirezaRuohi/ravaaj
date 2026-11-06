import { getPublicSiteUrl } from "@/lib/site-url";

/**
 * The same absolute URL is used for product canonical tags, JSON-LD and shares.
 * Encode once from the decoded database slug (including Persian slugs).
 */
export function getCanonicalProductUrl(slug: string): string {
  return `${getPublicSiteUrl()}/products/${encodeURIComponent(slug)}`;
}
