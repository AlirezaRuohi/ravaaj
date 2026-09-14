export const productCategories = [
  {
    slug: "ai",
    title: "هوش مصنوعی",
    description: "ابزارها و محصول‌هایی که با هوش مصنوعی کار را سریع‌تر، ساده‌تر یا هوشمندتر می‌کنند.",
    image: "/images/categories/ai.png",
  },
  {
    slug: "web",
    title: "وب‌سایت و SaaS",
    description: "سرویس‌های آنلاین، نرم‌افزارهای اشتراکی و محصول‌هایی که مستقیم روی وب استفاده می‌شوند.",
    image: "/images/categories/websites.png",
  },
  {
    slug: "development",
    title: "ابزار توسعه",
    description: "ابزارهایی برای برنامه‌نویسی، ساخت، تست و نگهداری محصول‌های نرم‌افزاری.",
    image: "/images/categories/tools.png",
  },
  {
    slug: "marketing",
    title: "بازاریابی",
    description: "محصول‌هایی برای جذب کاربر، فروش، محتوا و بهتر دیده‌شدن یک کسب‌وکار.",
    image: "/images/categories/articles.png",
  },
  {
    slug: "design",
    title: "طراحی",
    description: "ابزارها و سرویس‌هایی برای طراحی رابط، گرافیک، تجربه کاربری و کارهای خلاقانه.",
    image: "/images/categories/apps.png",
  },
  {
    slug: "productivity",
    title: "بهره‌وری",
    description: "ابزارهایی برای مدیریت کارها، زمان، تیم و جریان روزمره کار.",
    image: "/images/categories/apps.png",
  },
  {
    slug: "finance",
    title: "مالی",
    description: "محصول‌های مالی، پرداخت، حسابداری و ابزارهایی برای مدیریت بهتر پول.",
    image: "/images/categories/physical.png",
  },
  {
    slug: "education",
    title: "آموزش",
    description: "محصول‌هایی برای یادگیری، آموزش مهارت و ساخت تجربه‌های آموزشی بهتر.",
    image: "/images/categories/articles.png",
  },
] as const;

export type ProductCategorySlug = (typeof productCategories)[number]["slug"];

export function getProductCategoryFromSlug(value?: string | null) {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  return productCategories.find((category) => category.slug === normalized);
}

export function resolveProductCategoryQuery(value?: string | null) {
  if (!value) return undefined;
  return getProductCategoryFromSlug(value)?.title ?? (value.trim() || undefined);
}
