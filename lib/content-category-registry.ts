import { CONTENT_CATEGORIES } from "@/lib/content-taxonomy";
import { productCategories } from "@/lib/product-categories";

export const CATEGORY_SCOPES = ["products", "needs", "hamrahi"] as const;
export type CategoryScope = (typeof CATEGORY_SCOPES)[number];

export type ManagedContentCategory = {
  id: string;
  title: string;
  description: string;
  image: string | null;
  scopes: CategoryScope[];
  active: boolean;
  sortOrder: number;
};

const CONTENT_DESCRIPTIONS: Record<string, string> = {
  "اپلیکیشن موبایل": "اپ‌ها و تجربه‌های موبایلی.",
  "وب‌سایت و SaaS": "سرویس‌های آنلاین و نرم‌افزارهای تحت وب.",
  "ابزار دیجیتال": "ابزارهای نرم‌افزاری برای انجام سریع‌تر کارها.",
  خدمات: "خدمات و تجربه‌های کاربردی برای افراد و کسب‌وکارها.",
  سلامت: "سلامت، سبک زندگی و راهکارهای مرتبط.",
  مالی: "پرداخت، حسابداری و مدیریت بهتر پول.",
  "فروش و بازاریابی": "فروش، رشد، محتوا و جذب کاربر.",
  "بهره‌وری": "مدیریت زمان، تیم و جریان کار.",
  سایر: "موضوع‌های متنوع خارج از دسته‌های اصلی.",
};

const LEGACY_PRODUCT_CATEGORIES = [
  {
    id: "digital-tools",
    title: "ابزار دیجیتال",
    description: "ابزارهای دیجیتال برای ساده‌تر کردن کارهای روزمره.",
    image: "/images/categories/tools.png",
  },
  {
    id: "physical-product",
    title: "محصول فیزیکی",
    description: "کالاها و محصول‌های فیزیکی منتشرشده در رواج.",
    image: "/images/categories/physical.png",
  },
] as const;

function safeId(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "category";
}

function mergeCategory(
  map: Map<string, ManagedContentCategory>,
  item: Omit<ManagedContentCategory, "scopes"> & { scopes: CategoryScope[] },
) {
  const key = item.title.trim().toLocaleLowerCase("fa");
  const current = map.get(key);
  if (!current) {
    map.set(key, item);
    return;
  }
  map.set(key, {
    ...current,
    description: current.description || item.description,
    image: current.image || item.image,
    scopes: [...new Set([...current.scopes, ...item.scopes])] as CategoryScope[],
    sortOrder: Math.min(current.sortOrder, item.sortOrder),
  });
}

export function defaultManagedContentCategories(): ManagedContentCategory[] {
  const map = new Map<string, ManagedContentCategory>();

  productCategories.forEach((category, index) => {
    mergeCategory(map, {
      id: category.slug,
      title: category.title,
      description: category.description,
      image: category.image,
      scopes: ["products"],
      active: true,
      sortOrder: index * 10,
    });
  });

  LEGACY_PRODUCT_CATEGORIES.forEach((category, index) => {
    mergeCategory(map, {
      ...category,
      scopes: ["products"],
      active: true,
      sortOrder: 100 + index * 10,
    });
  });

  CONTENT_CATEGORIES.forEach((title, index) => {
    mergeCategory(map, {
      id: `content-${safeId(title)}`,
      title,
      description: CONTENT_DESCRIPTIONS[title] ?? `موضوع‌های مرتبط با ${title}.`,
      image: null,
      scopes: ["needs", "hamrahi"],
      active: true,
      sortOrder: index * 10,
    });
  });

  return [...map.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "fa"));
}

export function normalizeCategoryScopes(value: unknown): CategoryScope[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((scope): scope is CategoryScope => CATEGORY_SCOPES.includes(scope as CategoryScope)))];
}
