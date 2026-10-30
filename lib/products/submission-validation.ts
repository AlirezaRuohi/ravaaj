import {
  PRODUCT_MAX_TAGS,
  isDigitalProductSubmissionKind,
  isProductSubmissionCategory,
  isProductSubmissionKind,
  isProductSubmissionStage,
  resolveProductSubmissionKind,
} from "@/lib/products/submission-policy";
import { isValidEmailAddress, isValidIranianPhone, isValidPublicHttpUrl, isValidSlug, isValidTextInput } from "@/lib/validation/input-validation";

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
  | "scheduledAt"
  | "slug"
  | "phone"
  | "videoUrl"
  | "iconImageUrl"
  | "features"
  | "suitableFor"
  | "faq"
  | "documents"
  | "price"
  | "priceNote"
  | "problem"
  | "solution"
  | "competitiveAdvantage"
  | "businessModel"
  | "targetMarkets"
  | "relatedLinks"
  | "notes"
  | "socialNetwork"
  | "platform"
  | "language"
  | "accessModel";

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
  return isValidPublicHttpUrl(value, { max: 500, httpsOnly: true });
}
export function normalizeProductViewingUrl(value: unknown): string {
  const raw = text(value);
  if (/^[^\s/:?#@]+\.[^\s/:?#@]+(?::\d+)?(?:[/?#]|$)/u.test(raw) && !raw.includes("\\")) {
    return `https://${raw}`;
  }
  return raw;
}

export function isValidProductContactEmail(value: unknown) {
  const raw = text(value);
  if (!raw) return true;
  return isValidEmailAddress(raw);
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
  
  const optionalTextRules: Array<[ProductSubmissionValidationField, string, number, 0 | 1 | 2 | 3, boolean?]> = [
    ["name", "نام محصول", 80, 0],
    ["slug", "شناسه صفحه محصول", 70, 0],
    ["tagline", "توضیح زیر عنوان", 160, 0, true],
    ["shortDescription", "توضیح کوتاه محصول", 220, 0, true],
    ["description", "معرفی محصول", 1320, 0, true],
    ["problem", "صورت مسئله", 300, 1, true],
    ["solution", "راه‌حل محصول", 300, 1, true],
    ["competitiveAdvantage", "مزیت رقابتی", 300, 1],
    ["businessModel", "مدل کسب‌وکار", 500, 1, true],
    ["targetMarkets", "بازار هدف", 500, 1, true],
    ["price", "قیمت محصول", 80, 1],
    ["priceNote", "توضیح قیمت", 240, 1, true],
    ["platform", "پلتفرم", 80, 1],
    ["language", "زبان محصول", 80, 1],
    ["accessModel", "نوع دسترسی", 80, 1],
    ["launchAt", "زمان عرضه", 120, 1],
    ["socialNetwork", "شبکه اجتماعی", 40, 1],
    ["socialUrl", "آدرس شبکه اجتماعی", 500, 1],
    ["telegram", "شناسه تلگرام", 120, 1],
    ["phone", "تلفن تماس", 30, 1],
    ["videoUrl", "لینک ویدیو", 500, 2],
    ["relatedLinks", "لینک‌های مرتبط", 2000, 1, true],
    ["notes", "یادداشت تکمیلی", 1200, 1, true],
  ];

  for (const [field, label, max, step, multiline] of optionalTextRules) {
    const value = input[field];
    if (value === undefined || value === null || value === "") continue;
    if (!isValidTextInput(value, { max, multiline: multiline === true })) {
      add(field, `${label} بیش از حد مجاز یا دارای نویسه نامعتبر است.`, step);
    }
  }

  const slug = text(input.slug);
  if (slug && !isValidSlug(slug, 70)) {
    add("slug", "شناسه صفحه فقط می‌تواند شامل حروف، اعداد و خط تیره باشد.", 0);
  }

  const phone = text(input.phone);
  if (phone && !isValidIranianPhone(phone)) {
    add("phone", "شماره تماس باید یک شماره معتبر ایران باشد.", 1);
  }

  const socialUrlValue = text(input.socialUrl);
  if (socialUrlValue && !socialUrlValue.includes("://") && !socialUrlValue.startsWith("www.")
    && !/^@?[A-Za-z0-9._-]{2,64}$/u.test(socialUrlValue)) {
    add("socialUrl", "شناسه شبکه اجتماعی معتبر نیست.", 1);
  }

  const listRules: Array<[ProductSubmissionValidationField, string, number, number, 0 | 1]> = [
    ["features", "ویژگی‌های محصول", 10, 120, 1],
    ["suitableFor", "مخاطبان هدف", 8, 100, 1],
    ["relatedProducts", "محصولات مرتبط", 8, 100, 1],
  ];

  for (const [field, label, maxItems, maxLength, step] of listRules) {
    const value = input[field];
    if (value === undefined || value === null) continue;
    if (!Array.isArray(value) || value.length > maxItems
      || value.some((item) => !isValidTextInput(item, { min: 1, max: maxLength }))) {
      add(field, `${label} باید حداکثر ${maxItems.toLocaleString("fa-IR")} مورد معتبر داشته باشد.`, step);
    }
  }

  if (input.faq !== undefined && input.faq !== null && !Array.isArray(input.faq) && typeof input.faq !== "string") {
    add("faq", "ساختار پرسش‌های متداول معتبر نیست.", 1);
  }
  if (Array.isArray(input.faq)) {
    if (input.faq.length > 8 || input.faq.some((item) => !item || typeof item !== "object" || Array.isArray(item)
      || !isValidTextInput((item as Record<string, unknown>).question, { min: 1, max: 120 })
      || !isValidTextInput((item as Record<string, unknown>).answer, { min: 1, max: 350, multiline: true }))) {
      add("faq", "پرسش‌های متداول باید حداکثر ۸ مورد با پرسش و پاسخ معتبر باشند.", 1);
    }
  }

  if (Array.isArray(input.badges)) {
    if (input.badges.length > 8 || input.badges.some((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return true;
      const badge = item as Record<string, unknown>;
      return !isValidTextInput(badge.title, { min: 1, max: 100 })
        || (badge.description != null && !isValidTextInput(badge.description, { max: 240, multiline: true }))
        || (badge.link != null && text(badge.link) !== "" && !isSafeProductExternalUrl(badge.link))
        || (badge.imageUrl != null && text(badge.imageUrl) !== "" && !isSafeProductExternalUrl(badge.imageUrl));
    })) {
      add("badges", "نشان‌ها باید حداکثر ۸ مورد با عنوان و لینک معتبر باشند.", 1);
    }
  } else if (input.badges !== undefined && input.badges !== null) {
    add("badges", "ساختار نشان‌های محصول معتبر نیست.", 1);
  }

  for (const [field, label] of [["iconImageUrl", "آیکون"], ["coverImageUrl", "کاور"]] as const) {
    const value = text(input[field]);
    if (value && !isSafeProductExternalUrl(value)) {
      add(field, `آدرس فایل ${label} باید یک URL عمومی HTTPS معتبر باشد.`, 2);
    }
  }
  if (input.galleryUrls !== undefined && input.galleryUrls !== null) {
    if (!Array.isArray(input.galleryUrls) || input.galleryUrls.length > 10
      || input.galleryUrls.some((value) => !isSafeProductExternalUrl(value))) {
      add("galleryUrls", "گالری باید حداکثر ۱۰ تصویر با آدرس عمومی HTTPS معتبر داشته باشد.", 2);
    }
  }
  const videoFileUrl = text(input.videoFileUrl);
  if (videoFileUrl && !isSafeProductExternalUrl(videoFileUrl)) {
    add("videoUrl", "فایل ویدیویی باید یک آدرس عمومی HTTPS معتبر داشته باشد.", 2);
  }
  if (input.documents !== undefined && input.documents !== null) {
    if (!Array.isArray(input.documents) || input.documents.length > 10
      || input.documents.some((item) => !item || typeof item !== "object" || Array.isArray(item)
        || !isValidTextInput((item as Record<string, unknown>).name, { min: 1, max: 120 })
        || !isSafeProductExternalUrl((item as Record<string, unknown>).url))) {
      add("documents", "فایل‌های پیوست باید حداکثر ۱۰ مورد با نام و آدرس معتبر داشته باشند.", 2);
    }
  }


  if (requirePublicationFields) {
    if (!text(input.name)) add("name", "نام محصول را وارد کن.", 0);
    const kind = resolveProductSubmissionKind(input.kind, input.category);
    if (!kind || !isProductSubmissionKind(kind)) {
      add("kind", "دسته اصلی محصول را انتخاب کن.", 0);
    }
    if (kind && isDigitalProductSubmissionKind(kind) && (!text(input.category) || !isProductSubmissionCategory(input.category))) {
      add("category", "حوزه کاربرد معتبر برای محصول انتخاب کن.", 0);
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

  const videoUrl = text(input.videoUrl);
  if (videoUrl && !isSafeProductExternalUrl(videoUrl)) {
    add("videoUrl", "لینک ویدیو باید یک آدرس عمومی HTTPS معتبر باشد.", 2);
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
    if (!scheduledAt || Number.isNaN(Date.parse(scheduledAt)) || Date.parse(scheduledAt) <= Date.now()) {
      add("scheduledAt", "زمان انتشار برنامه‌ریزی‌شده باید معتبر و در آینده باشد.", 3);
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
