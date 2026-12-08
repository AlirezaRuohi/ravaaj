import { productCategories } from "@/lib/product-categories";
import { metadataSeoNoIndex, publicProductIndexingDecision } from "@/lib/seo/product-content-quality";

const EDITORIAL = {
  "productivity-business": {
    aliases: ["بهره‌وری و مدیریت کسب‌وکار", "کسب‌وکار و بهره‌وری", "بهره‌وری"],
    focus: "برای انتخاب ابزارهای مدیریت کار و عملیات، ابتدا روشن کنید چه کاری تکراری است، چه کسانی با ابزار کار می‌کنند و آیا انتقال اطلاعات از روش فعلی ممکن است.",
    checklist: ["مدیریت دسترسی و همکاری اعضای تیم", "امکان انتقال یا خروجی گرفتن از داده‌ها", "تناسب جریان کار واقعی با امکانات محصول"],
    blogKeys: ["operations", "product"],
  },
  "marketing-sales": {
    aliases: ["بازاریابی و فروش", "فروش و بازاریابی"],
    focus: "ابزارهای جذب مخاطب و فروش را با هدف مشخص ارزیابی کنید: رصد سرنخ، ارتباط با مشتری، اندازه‌گیری تبدیل و هزینهٔ اجرای فرایند.",
    checklist: ["تعریف مخاطب و مسئلهٔ مشخص", "امکان اندازه‌گیری نتیجه و دریافت گزارش", "شفافیت مدل قیمت‌گذاری و محدودیت دسترسی"],
    blogKeys: ["marketing", "growth"],
  },
  "development-product": {
    aliases: ["برنامه‌نویسی و ساخت محصول", "برنامه‌نویسی و فناوری", "ابزار توسعه"],
    focus: "در ابزارهای فنی، سازگاری با پشتهٔ موجود، مستندات، روش اتصال، شیوهٔ پشتیبانی و امکان خروج از سرویس اهمیت دارد.",
    checklist: ["مستندات و راهنمای شروع", "سازگاری فنی و محدودیت‌های API یا سرویس", "امنیت داده‌ها و نگهداری پروژه"],
    blogKeys: ["product", "operations"],
  },
  "design-content": {
    aliases: ["طراحی و تولید محتوا"],
    focus: "ابزارهای طراحی و محتوا را با نوع خروجی، امکان همکاری، حق استفاده از فایل‌ها و سرعت اصلاح نسخه‌های بعدی مقایسه کنید.",
    checklist: ["نوع و کیفیت خروجی قابل دریافت", "مالکیت و امکان خروجی گرفتن از فایل‌ها", "پشتیبانی از فارسی و همکاری تیمی"],
    blogKeys: ["users", "product"],
  },
  "finance-accounting": {
    aliases: ["مالی و حسابداری"],
    focus: "برای ابزارهای مالی، نحوهٔ ثبت و دریافت داده، سطح دسترسی، گزارش‌گیری و تناسب با نیازهای قانونی کسب‌وکار را بررسی کنید.",
    checklist: ["گزارش و خروجی دادهٔ مالی", "سطح دسترسی و حفاظت از اطلاعات", "شرایط دسترسی، پشتیبانی و هزینه"],
    blogKeys: ["operations", "growth"],
  },
  "education-learning": {
    aliases: ["آموزش و یادگیری"],
    focus: "محصول آموزشی را با نیاز یادگیرنده، شکل محتوا، امکان تمرین یا ارزیابی و شفافیت شیوهٔ دسترسی بررسی کنید.",
    checklist: ["مخاطب و پیش‌نیازهای یادگیری", "نوع محتوای آموزشی و تمرین", "امکان مشاهدهٔ پیشرفت و شرایط دسترسی"],
    blogKeys: ["users", "product"],
  },
} as const;

export const MIN_CATEGORY_HUB_PRODUCTS = 2;
export const PRODUCT_CATEGORY_HUBS = productCategories.map((item) => ({
  ...item,
  ...EDITORIAL[item.slug],
  href: `/categories/products/${item.slug}`,
}));

export type ProductCategoryHub = (typeof PRODUCT_CATEGORY_HUBS)[number];

export function getProductCategoryHub(slug: string | null | undefined) {
  if (!slug) return null;
  return PRODUCT_CATEGORY_HUBS.find((hub) => hub.slug === slug) ?? null;
}

export function productCategoryHubForLabel(label: string | null | undefined) {
  const normalized = (label ?? "").trim().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").toLocaleLowerCase("fa-IR");
  return PRODUCT_CATEGORY_HUBS.find((hub) => hub.aliases.some((alias) =>
    alias.replace(/\u200c/g, " ").replace(/\s+/g, " ").toLocaleLowerCase("fa-IR") === normalized,
  )) ?? null;
}

/** Select only already-public articles fetched by the store; preserve its newest-first order. */
export function getRelatedArticlesForProductCategoryHub<T extends { slug: string; categoryKey: string }>(
  hub: ProductCategoryHub,
  articles: readonly T[],
  limit = 3,
): T[] {
  if (!Number.isFinite(limit) || limit < 1) return [];
  const keys = new Set<string>(hub.blogKeys);
  const seen = new Set<string>();
  const selected: T[] = [];
  for (const article of articles) {
    if (!article.slug.trim() || !keys.has(article.categoryKey) || seen.has(article.slug)) continue;
    seen.add(article.slug);
    selected.push(article);
    if (selected.length >= Math.min(3, Math.trunc(limit))) break;
  }
  return selected;
}

export function blogCategoryHubSlug(categoryKey: string) {
  const mappings: Record<string, string> = {
    product: "development-product",
    marketing: "marketing-sales",
    users: "design-content",
    growth: "marketing-sales",
    operations: "productivity-business",
  };
  return mappings[categoryKey] ?? null;
}

export type CategoryProductCandidate = {
  slug: string;
  title: string;
  kind: string | null;
  category: string | null;
  description: string | null;
  tagline: string | null;
  metadata: unknown;
  updatedAt: Date;
};

export function filterEligibleCategoryProducts(
  hub: ProductCategoryHub,
  candidates: readonly CategoryProductCandidate[],
) {
  const unique = new Set<string>();
  return candidates.filter((product) => {
    if (!product.slug.trim() || unique.has(product.slug)) return false;
    if (productCategoryHubForLabel(product.category)?.slug !== hub.slug) return false;
    const decision = publicProductIndexingDecision({
      name: product.title, kind: product.kind, category: product.category,
      description: product.description, tagline: product.tagline,
      seoNoIndex: metadataSeoNoIndex(product.metadata),
    });
    if (!decision.indexable) return false;
    unique.add(product.slug);
    return true;
  });
}

export function hasEnoughCategoryContent(products: readonly unknown[]) {
  return products.length >= MIN_CATEGORY_HUB_PRODUCTS;
}
