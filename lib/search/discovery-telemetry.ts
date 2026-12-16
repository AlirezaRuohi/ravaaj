import { productCategories } from "@/lib/product-categories";
import { PRODUCT_PRIMARY_CATEGORIES } from "@/lib/products/submission-policy";
import { DISCOVERY_CATEGORIES } from "@/lib/search/category-taxonomy";
import { normalizePublicSearchText } from "@/lib/search/normalization";

export type SearchSurface = "directory" | "global";
export const SEARCH_GAP_SOURCE = "search_without_results";

export function cleanSearchGapQuery(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 120) return null;
  const raw = value.normalize("NFKC");
  if (/@|[:/\\]|www\.|[\p{N}\s()+.-]{9,}/iu.test(raw)) return null;
  const query = normalizePublicSearchText(raw);
  if (query.length < 2 || !/\p{L}/u.test(query) || /\d{5,}/.test(query)) return null;
  return query;
}

const categoryLabels = new Set([
  ...productCategories.map(({ title }) => title),
  ...PRODUCT_PRIMARY_CATEGORIES,
  ...DISCOVERY_CATEGORIES.map(({ label }) => label),
  "هوش مصنوعی", "ابزار و SaaS", "وب‌سایت", "اپلیکیشن", "ابزار دیجیتال",
]);

export function cleanSearchGapCategory(value: unknown): string | null {
  return typeof value === "string" && categoryLabels.has(value) ? value : null;
}

export function recordSearchGap(value: string, surface: SearchSurface, dimension: "query" | "category" = "query") {
  const clean = dimension === "category" ? cleanSearchGapCategory : cleanSearchGapQuery;
  if (!clean(value) || navigator.doNotTrack === "1") return;
  void fetch("/api/analytics/discovery", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    keepalive: true,
    body: JSON.stringify({ event: "search_empty", query: value, surface, dimension }),
  }).catch(() => undefined);
}
