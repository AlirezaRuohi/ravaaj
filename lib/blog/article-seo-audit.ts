import type { RichNode } from "./rich-document";

export type SeoAuditArticle = {
  title: string;
  excerpt: string;
  seoTitle?: string;
  seoDescription?: string;
  richDocument?: RichNode | null;
};
export type SeoAuditCheck = { id: string; label: string; passed: boolean; guidance: string };
export type SeoAuditResult = { score: number; checks: SeoAuditCheck[]; wordCount: number; internalLinks: number; missingImageAlts: number };

/** Editorial checklist only; this is not a Google ranking or indexing score. */
export function auditArticleSeo(article: SeoAuditArticle): SeoAuditResult {
  const title = (article.seoTitle?.trim() || article.title.trim());
  const description = (article.seoDescription?.trim() || article.excerpt.trim());
  const words: string[] = [];
  let headings = 0;
  let missingImageAlts = 0;
  const internalLinks = new Set<string>();

  function visit(node: RichNode, depth = 0) {
    if (depth > 20) return;
    if (node.type === "heading" && Number(node.attrs?.level) === 2) headings += 1;
    if (node.type === "image" && !String(node.attrs?.alt ?? "").trim()) missingImageAlts += 1;
    if (node.type === "text") {
      if (node.text) words.push(node.text);
      for (const mark of node.marks ?? []) {
        if (mark.type !== "link") continue;
        const href = String(mark.attrs?.href ?? "");
        if (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/api/")) {
          internalLinks.add(href.split("#")[0]);
        }
      }
    }
    for (const child of node.content ?? []) visit(child, depth + 1);
  }
  if (article.richDocument) visit(article.richDocument);
  const wordCount = words.join(" ").trim().split(/\s+/u).filter(Boolean).length;

  const checks: SeoAuditCheck[] = [
    { id: "title", label: "عنوان سئو", passed: title.length >= 20 && title.length <= 70, guidance: "عنوان مشخص و توصیفی با طول تقریبی ۲۰ تا ۷۰ نویسه بنویسید." },
    { id: "description", label: "توضیحات متا", passed: description.length >= 70 && description.length <= 170, guidance: "توضیح یکتا و مفید با طول تقریبی ۷۰ تا ۱۷۰ نویسه اضافه کنید." },
    { id: "summary", label: "خلاصه", passed: article.excerpt.trim().length >= 70, guidance: "خلاصه مقاله باید مسئله و ارزش مطالعه را روشن کند." },
    { id: "content", label: "متن اصلی", passed: wordCount >= 250, guidance: "محتوای کاربردی و کامل بنویسید؛ صرفاً افزایش تعداد کلمات هدف نیست." },
    { id: "headings", label: "ساختار تیترها", passed: headings >= 2, guidance: "برای بخش‌بندی متن دست‌کم دو تیتر H2 مرتبط قرار دهید." },
    { id: "links", label: "لینک‌سازی داخلی", passed: internalLinks.size >= 1, guidance: "از داخل متن به صفحه مرتبط دیگری در رواج لینک دهید." },
    { id: "images", label: "متن جایگزین تصاویر", passed: missingImageAlts === 0, guidance: "برای تصاویر محتوایی متن جایگزین توصیفی اضافه کنید." },
  ];
  return {
    score: Math.round(100 * checks.filter((check) => check.passed).length / checks.length),
    checks, wordCount, internalLinks: internalLinks.size, missingImageAlts,
  };
}
