import {
  PRODUCT_APPLICATION_CATEGORIES,
  resolveProductApplicationCategory,
  type ProductApplicationCategoryKey,
} from "@/lib/products/submission-policy";

const PRESENTATION: Record<ProductApplicationCategoryKey, { description: string; image: string }> = {
  "productivity-business": {
    description: "ابزارهایی برای مدیریت کارها، زمان، تیم، عملیات و جریان روزمره کسب‌وکار.",
    image: "/images/categories/apps.png",
  },
  "marketing-sales": {
    description: "محصول‌هایی برای جذب کاربر، فروش، رشد، ارتباط با مشتری و بازاریابی.",
    image: "/images/categories/articles.png",
  },
  "development-product": {
    description: "ابزارهایی برای برنامه‌نویسی، طراحی فنی، ساخت، تست و نگهداری محصول.",
    image: "/images/categories/tools.png",
  },
  "design-content": {
    description: "ابزارها و سرویس‌هایی برای طراحی، تجربه کاربری، گرافیک و تولید محتوا.",
    image: "/images/categories/apps.png",
  },
  "finance-accounting": {
    description: "محصول‌های مالی، پرداخت، حسابداری و ابزارهایی برای مدیریت بهتر پول.",
    image: "/images/categories/physical.png",
  },
  "education-learning": {
    description: "محصول‌هایی برای آموزش، یادگیری مهارت و ساخت تجربه‌های آموزشی.",
    image: "/images/categories/articles.png",
  },
};

export const productCategories = PRODUCT_APPLICATION_CATEGORIES.map((category) => ({
  slug: category.key,
  title: category.title,
  description: PRESENTATION[category.key].description,
  image: PRESENTATION[category.key].image,
}));

export type ProductCategorySlug = ProductApplicationCategoryKey;

const AMBIGUOUS_LEGACY_QUERY_TITLES: Record<string, string> = {
  ai: "هوش مصنوعی",
  web: "وب‌سایت و SaaS",
  "tools-saas": "ابزار و SaaS",
};

export function getProductCategoryFromSlug(value?: string | null) {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  const canonical = productCategories.find((category) => category.slug === normalized);
  if (canonical) return canonical;

  const resolvedTitle = resolveProductApplicationCategory(normalized);
  return resolvedTitle ? productCategories.find((category) => category.title === resolvedTitle) : undefined;
}

export function resolveProductCategoryQuery(value?: string | null) {
  if (!value) return undefined;
  const normalized = value.trim();
  if (!normalized) return undefined;
  return getProductCategoryFromSlug(normalized)?.title
    ?? AMBIGUOUS_LEGACY_QUERY_TITLES[normalized.toLowerCase()]
    ?? resolveProductApplicationCategory(normalized)
    ?? normalized;
}


const discoveryKindsByCategory: Record<string, readonly string[]> = {
  "هوش مصنوعی": ["ai", "agent"],
  "ابزار و SaaS": ["saas", "tool", "digital", "ai", "plugin", "api", "automation", "agent", "bot"],
};

export function getProductCategoryDiscoveryKinds(category: string | undefined) {
  return category && Object.hasOwn(discoveryKindsByCategory, category)
    ? discoveryKindsByCategory[category]
    : undefined;
}
