import { isIndexableDigitalProduct } from "./digital-products";

type QualityProduct = {
  name?: string | null;
  title?: string | null;
  tagline?: string | null;
  description?: string | null;
  kind?: string | null;
  category?: string | null;
  seoNoIndex?: boolean | null;
  problem?: string | null;
  solution?: string | null;
  suitableFor?: readonly string[] | null;
  features?: readonly string[] | null;
  creator?: { name?: string | null } | null;
  lastUpdate?: string | null;
  productInfo?: readonly { label: string; value: string }[] | null;
};

/** Only a deliberately labelled fixture is treated as a demo; beta-stage real products are valid. */
export function isExplicitSampleProductName(value: string | null | undefined): boolean {
  return /(?:^|[\s—–-])(?:نمونه[\s‌]+آزمایشی|نمونه[\s‌]+تستی)\s*$/u.test((value ?? "").trim())
    || /(?:^|[\s—–-])(?:test fixture|demo fixture)\s*$/i.test((value ?? "").trim());
}

const value = (input: string | null | undefined) => (input ?? "").trim();
const present = (input: string | null | undefined) => value(input).length > 0;

function publicFact(product: QualityProduct, labels: readonly string[]) {
  return (product.productInfo ?? []).some((item) =>
    labels.includes(item.label.trim()) && present(item.value),
  );
}

/**
 * An advisory checklist, not a claim that the product or creator was independently verified.
 * Absence of optional fields does not itself suppress established public product pages.
 */
export function productContentChecklist(product: QualityProduct) {
  const summary = value(product.description) || value(product.tagline);
  const name = value(product.name) || value(product.title);
  const list = (values?: readonly string[] | null) => Boolean(values?.some((item) => present(item)));
  const checks = [
    { id: "name", label: "نام محصول", complete: Boolean(name) },
    { id: "summary", label: "شرح کاربرد و معرفی", complete: summary.length >= 36 },
    { id: "problem", label: "مسئله واقعی", complete: present(product.problem) },
    { id: "solution", label: "راه‌حل ارائه‌شده", complete: present(product.solution) },
    { id: "audience", label: "مخاطب هدف", complete: list(product.suitableFor) },
    { id: "features", label: "امکانات", complete: list(product.features) },
    { id: "access", label: "مدل دسترسی", complete: publicFact(product, ["مدل دسترسی"]) },
    { id: "price", label: "قیمت یا شرایط واقعی دسترسی", complete: publicFact(product, ["قیمت", "توضیح قیمت"]) },
    { id: "limitations", label: "محدودیت‌ها", complete: publicFact(product, ["محدودیت‌ها", "محدودیت", "شرایط استفاده"]) },
    { id: "evidence", label: "منبع یا شواهد", complete: publicFact(product, ["شواهد", "منبع", "مستندات"]) },
    { id: "creator", label: "انتساب سازنده", complete: Boolean(value(product.creator?.name) && value(product.creator?.name) !== "سازنده رواج") },
    { id: "updated", label: "تاریخ به‌روزرسانی", complete: present(product.lastUpdate) },
  ];
  return { checks, complete: checks.filter((item) => item.complete).length, total: checks.length };
}

/**
 * Hard indexing blockers are deliberately narrow: non-digital, explicitly opted-out,
 * clearly labelled test fixtures, or no meaningful description. Optional checklist
 * gaps are advisory only, so existing useful products are not broadly deindexed.
 */
export function publicProductIndexingDecision(product: QualityProduct) {
  const reasons: string[] = [];
  const name = value(product.name) || value(product.title);
  const description = value(product.description);
  const tagline = value(product.tagline);
  if (!isIndexableDigitalProduct(product)) reasons.push("non-digital-or-unknown-kind");
  if (!name) reasons.push("missing-name");
  if (isExplicitSampleProductName(name)) reasons.push("explicit-test-fixture");
  if (product.seoNoIndex === true) reasons.push("explicit-opt-out");
  if (description.length < 36 && tagline.length < 36) reasons.push("thin-description");
  return { indexable: reasons.length === 0, reasons };
}

export function metadataSeoNoIndex(metadata: unknown): boolean {
  return Boolean(metadata && typeof metadata === "object"
    && !Array.isArray(metadata)
    && (metadata as Record<string, unknown>).seoNoIndex === true);
}
