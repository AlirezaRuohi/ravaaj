import { metadataSeoNoIndex, publicProductIndexingDecision, isExplicitSampleProductName } from "./product-content-quality";
import { PRODUCT_CATEGORY_HUBS, productCategoryHubForLabel } from "./product-category-hubs";

export const REPORT_PATH = "/guide/digital-product-report";
export const REPORT_TITLE = "آمار محصولات دیجیتال و نیازهای عمومی ثبت‌شده در رواج";
export const REPORT_DESCRIPTION = "آمار به‌روز محصولات دیجیتال قابل معرفی و نیازهای عمومی ثبت‌شده در رواج، به تفکیک موضوع و ماه انتشار، همراه با روش شمارش و محدودیت داده.";
export const REPORT_ROW_LIMIT = 5000;
const PUBLIC = new Set(["approved", "published"]);
type CommonRow = { status: string; title: string; slug: string; metadata: unknown; category: string | null; publishedAt: Date | null };
export type ReportProductRow = CommonRow & { kind: string | null; description: string | null; tagline: string | null };
export type ReportNeedRow = CommonRow & { contentKind: string };
function metadataPublic(value: unknown) {
  const flag = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>).allowPublic : undefined;
  return flag !== false && flag !== "false";
}
function valid(row: CommonRow) {
  return PUBLIC.has(row.status) && !!row.slug.trim() && !!row.title.trim() && metadataPublic(row.metadata) && !metadataSeoNoIndex(row.metadata) && !isExplicitSampleProductName(row.title);
}
function unique<T extends CommonRow>(rows: readonly T[]) {
  const seen = new Set<string>();
  return rows.filter(row => {
    if (seen.has(row.slug)) return false;
    seen.add(row.slug);
    return true;
  });
}
export function buildEcosystemReport(products: readonly ReportProductRow[], needs: readonly ReportNeedRow[], asOf: Date) {
  if (products.length > REPORT_ROW_LIMIT || needs.length > REPORT_ROW_LIMIT) return null;
  const publicProducts = unique(products.filter(row => valid(row) && publicProductIndexingDecision({ ...row, seoNoIndex: metadataSeoNoIndex(row.metadata) }).indexable));
  const publicNeeds = unique(needs.filter(row => valid(row) && row.contentKind === "need"));
  const categories = [...PRODUCT_CATEGORY_HUBS.map(hub => ({ key: String(hub.slug), label: hub.title, count: 0 })), { key: "other", label: "سایر یا دسته نامشخص", count: 0 }];
  for (const product of publicProducts) {
    const key = productCategoryHubForLabel(product.category)?.slug ?? "other";
    const entry = categories.find(item => item.key === key)!;
    entry.count++;
  }
  // Three completed Gregorian UTC months, never the incomplete current month.
  const months = [3, 2, 1].map(offset => {
    const start = new Date(Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth() - offset, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const within = (row: CommonRow) => row.publishedAt !== null && row.publishedAt >= start && row.publishedAt < end;
    return { month: start.toISOString().slice(0, 7), products: publicProducts.filter(within).length, needs: publicNeeds.filter(within).length };
  });
  return {
    asOf: asOf.toISOString(), products: publicProducts.length, needs: publicNeeds.length, categories, months,
    productsWithoutPublicationDate: publicProducts.filter(row => !row.publishedAt).length,
    needsWithoutPublicationDate: publicNeeds.filter(row => !row.publishedAt).length,
  };
}
export type EcosystemReport = NonNullable<ReturnType<typeof buildEcosystemReport>>;
