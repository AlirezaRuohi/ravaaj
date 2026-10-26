import {
  PRODUCT_MAX_TAGS,
  isDigitalProductSubmissionKind,
  isProductSubmissionCategory,
  isProductSubmissionKind,
  isProductSubmissionStage,
  resolveProductSubmissionKind,
} from "@/lib/products/submission-policy";

export type ProductSubmissionValidationField =
  | "name"
  | "kind"
  | "category"
  | "tags"
  | "tagline"
  | "shortDescription"
  | "description"
  | "stage"
  | "coverImageUrl"
  | "galleryUrls"
  | "email"
  | "website"
  | "demoUrl"
  | "purchaseUrl"
  | "socialUrl"
  | "badges"
  | "acceptedTerms"
  | "scheduledAt";

export type ProductSubmissionValidationIssue = {
  field: ProductSubmissionValidationField;
  message: string;
  step: 0 | 1 | 2 | 3;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase();
  return host === "localhost"
    || host === "127.0.0.1"
    || host === "0.0.0.0"
    || host === "::1"
    || /^10\./.test(host)
    || /^192\.168\./.test(host)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}

export function isSafeProductExternalUrl(value: unknown) {
  const raw = text(value);
  if (!raw || raw.startsWith("/") || raw.startsWith("//")) return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    if (!url.hostname || isPrivateHost(url.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function normalizeProductViewingUrl(value: unknown): string {
  const raw = text(value);
  if (/^[^\\s/:?#@]+\\.[^\\s/:?#@]+(?::\\d+)?(?:[/?#]|$)/u.test(raw) && !raw.includes("\\\\")) {
    return `https://${raw}`;
  }
  return raw;
}

export function isValidProductContactEmail(value: unknown) {
  const raw = text(value);
  if (!raw) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
}

function badgeLinks(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const link = text((item as Record<string, unknown>).link);
    return link ? [link] : [];
  });
}

export function validateProductSubmission(
  input: Record<string, unknown>,
  options: { requirePublicationFields?: boolean } = {},
): ProductSubmissionValidationIssue[] {
  const issues: ProductSubmissionValidationIssue[] = [];
  const requirePublicationFields = options.requirePublicationFields === true;

  const add = (field: ProductSubmissionValidationField, message: string, step: 0 | 1 | 2 | 3) => {
    if (!issues.some((issue) => issue.field === field)) issues.push({ field, message, step });
  };

  if (requirePublicationFields) {
    if (!text(input.name)) add("name", "نام محصول را وارد کن.", 0);
    const kind = resolveProductSubmissionKind(input.kind, input.category);
    if (!kind || !isProductSubmissionKind(kind)) {
      add("kind", "نوع عرضه محصول را انتخاب کن.", 0);
    }
    if (kind && isDigitalProductSubmissionKind(kind) && (!text(input.category) || !isProductSubmissionCategory(input.category))) {
      add("category", "برای محصول دیجیتال یک دسته کاربردی معتبر انتخاب کن.", 0);
    }
    const tags = Array.isArray(input.tags)
      ? input.tags.map((item) => text(item)).filter(Boolean)
      : [];
    const uniqueTags = new Set(tags.map((item) => item.toLocaleLowerCase("fa-IR")));
    if (tags.length > PRODUCT_MAX_TAGS) {
      add("tags", `برای انتشار حداکثر ${PRODUCT_MAX_TAGS.toLocaleString("fa-IR")} برچسب کاربردی انتخاب کن.`, 0);
    } else if (uniqueTags.size !== tags.length) {
      add("tags", "برچسب‌های تکراری را حذف کن.", 0);
    }
    if (!text(input.tagline)) add("tagline", "توضیح زیر عنوان را وارد کن.", 0);
    if (!text(input.shortDescription)) add("shortDescription", "توضیح کوتاه محصول را کامل کن.", 0);
    if (!text(input.description)) add("description", "معرفی محصول را کامل کن.", 0);
    if (!text(input.stage) || !isProductSubmissionStage(input.stage)) add("stage", "وضعیت توسعه محصول معتبر نیست.", 0);
  }

  if (requirePublicationFields) {
    const coverImageUrl = text(input.coverImageUrl);
    const galleryUrls = Array.isArray(input.galleryUrls) ? input.galleryUrls.map(text).filter(Boolean) : [];
    if (!coverImageUrl) add("coverImageUrl", "برای ارسال محصول، تصویر کاور را بارگذاری کن.", 2);
    if (!galleryUrls.some((url) => url !== coverImageUrl)) {
      add("galleryUrls", "حداقل یک تصویر جدا از کاور به گالری محصول اضافه کن.", 2);
    }
  }

  if (requirePublicationFields && !text(input.demoUrl)) {
    add("demoUrl", "لینک مشاهده محصول را وارد کن.", 1);
  }

  if (!isValidProductContactEmail(input.email)) {
    add("email", "ایمیل تماس معتبر نیست؛ نمونه درست: hello@example.com", 1);
  }

  for (const [field, label] of [
    ["website", "لینک رسمی"],
    ["demoUrl", "لینک مشاهده محصول"],
    ["purchaseUrl", "لینک خرید"],
  ] as const) {
    const value = text(input[field]);
    if (value && !isSafeProductExternalUrl(field === "demoUrl" ? normalizeProductViewingUrl(value) : value)) {
      add(field, field === "demoUrl"
        ? "لینک مشاهده محصول باید آدرس عمومی معتبر باشد؛ مانند test.com یا https://test.com."
        : `${label} باید یک آدرس عمومی HTTPS بدون نام کاربری یا رمز باشد.`, 1);
    }
  }

  const socialUrl = text(input.socialUrl);
  if (socialUrl && (socialUrl.includes("://") || socialUrl.startsWith("www.")) && !isSafeProductExternalUrl(socialUrl)) {
    add("socialUrl", "اگر لینک شبکه اجتماعی وارد می‌کنی، باید آدرس عمومی HTTPS معتبر باشد.", 1);
  }

  if (badgeLinks(input.badges).some((link) => !isSafeProductExternalUrl(link))) {
    add("badges", "لینک مرجع نشان باید آدرس عمومی HTTPS معتبر و بدون اطلاعات ورود باشد.", 1);
  }

  if (requirePublicationFields && input.acceptedTerms !== true) {
    add("acceptedTerms", "برای ارسال نهایی باید قوانین و شرایط انتشار را تأیید کنی.", 3);
  }

  if (input.publishMode === "scheduled") {
    const scheduledAt = text(input.scheduledAt);
    if (!scheduledAt || Number.isNaN(Date.parse(scheduledAt))) {
      add("scheduledAt", "زمان انتشار برنامه‌ریزی‌شده معتبر نیست.", 3);
    }
  }

  return issues;
}

export function validateProductSubmissionStep(
  input: Record<string, unknown>,
  step: number,
  options: { requirePublicationFields?: boolean } = { requirePublicationFields: true },
) {
  return validateProductSubmission(input, options).filter((issue) => issue.step === step);
}

export function productSubmissionFieldErrors(issues: ProductSubmissionValidationIssue[]) {
  return Object.fromEntries(issues.map((issue) => [issue.field, issue.message])) as Partial<Record<ProductSubmissionValidationField, string>>;
}
