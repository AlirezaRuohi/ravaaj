const ARTICLE_SEO_DESCRIPTIONS: Record<string, string> = {
  "ai-era-product-success": "در این مقاله، عوامل موفقیت محصول دیجیتال در عصر هوش مصنوعی را مرور می‌کنیم؛ از شناخت مسئله و تجربه کاربر تا بازاریابی، بازخورد و بهبود مستمر.",
};

export function normalizeArticleSeoTitle(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/(?:\s*(?:\||–|—)\s*(?:مجله\s+)?رواج\s*)+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getArticleSeoDescription(
  slug: string,
  description: string | null | undefined,
  excerpt: string | null | undefined,
): string {
  const current = (description || excerpt || "").replace(/\s+/g, " ").trim();
  if (current.length <= 160) return current;
  return ARTICLE_SEO_DESCRIPTIONS[slug] || `${current.slice(0, 157).trimEnd()}…`;
}
