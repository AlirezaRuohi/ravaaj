const LONG_ARTICLE_DESCRIPTION_OVERRIDES: Readonly<Record<string, string>> = {
  "ai-era-product-success":
    "هوش مصنوعی ساخت محصول را سریع‌تر کرده، اما موفقیت به شناخت مسئله، بازار، توزیع، اعتماد و مدل درآمدی وابسته است؛ راهکارهای عملی برای بنیان‌گذاران.",
};

const BRAND_SUFFIX = /\s*(?:\||–|-)\s*(?:مجله\s+)?رواج\s*$/u;

/** The article layout appends «مجله رواج»; remove a duplicate brand suffix from stored SEO titles. */
export function normalizeArticleSeoTitle(title: string): string {
  let normalized = title.trim();
  while (BRAND_SUFFIX.test(normalized)) {
    normalized = normalized.replace(BRAND_SUFFIX, "").trim();
  }
  return normalized;
}

/** Replace only the known overlong legacy description; valid admin-edited copy stays authoritative. */
export function getArticleSeoDescription(slug: string, description: string, excerpt: string): string {
  const current = description.trim();
  const override = LONG_ARTICLE_DESCRIPTION_OVERRIDES[slug];
  if (override && current.length > 160) return override;
  return current || excerpt.trim();
}
