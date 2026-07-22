import { normalizePublicSearchText } from "@/lib/search/normalization";

export const DISCOVERY_CATEGORIES = [
  {
    key: "apps",
    label: "اپ موبایل",
    description: "اپلیکیشن‌های موبایل و تجربه‌های طراحی‌شده برای تلفن همراه",
    aliases: ["اپلیکیشن موبایل", "اپلیکیشن", "اپ", "موبایل", "mobile app", "mobile", "app", "apps", "application"],
  },
  {
    key: "websites",
    label: "وب و SaaS",
    description: "وب‌سایت‌ها، وب‌اپ‌ها، سرویس‌های آنلاین، SaaS و APIها",
    aliases: ["وب‌سایت و SaaS", "وب سایت و saas", "وب‌سایت", "وبسایت", "وب", "website", "web", "saas", "site", "web app"],
  },
  {
    key: "tools",
    label: "ابزار دیجیتال",
    description: "ابزارهای آنلاین، نرم‌افزارها، اتوماسیون و راهکارهای دیجیتال",
    aliases: ["ابزار", "ابزار آنلاین", "نرم افزار", "نرم‌افزار", "اتوماسیون", "digital tool", "tool", "tools", "utility", "software"],
  },
  {
    key: "physical",
    label: "محصول فیزیکی",
    description: "کالاها، محصولات واقعی و طراحی‌های آماده تولید",
    aliases: ["فیزیکی", "کالا", "محصول واقعی", "physical", "physical product", "goods"],
  },
  {
    key: "hardware",
    label: "سخت‌افزار",
    description: "سخت‌افزار، گجت، اینترنت اشیا و نمونه‌های مهندسی",
    aliases: ["سخت افزار", "گجت", "اینترنت اشیا", "iot", "hardware", "gadget", "device"],
  },
  {
    key: "services",
    label: "خدمات",
    description: "خدمات تخصصی، مشاوره، اجرا، پشتیبانی و راهکارهای حرفه‌ای",
    aliases: ["خدمت", "سرویس", "مشاوره", "service", "services", "consulting"],
  },
  {
    key: "content",
    label: "محتوا",
    description: "مقاله، دوره، راهنما، آموزش و سایر محتوای قابل استفاده",
    aliases: ["آموزش و محتوا", "آموزش", "مقاله", "دوره", "راهنما", "education", "content", "course", "article", "guide"],
  },
] as const;

export type DiscoveryCategoryKey = (typeof DISCOVERY_CATEGORIES)[number]["key"];
export type CategoryKey = "all" | DiscoveryCategoryKey;

export const SEARCH_CATEGORY_KEYS = [
  "all",
  ...DISCOVERY_CATEGORIES.map((category) => category.key),
] as const satisfies readonly CategoryKey[];

const LEGACY_CATEGORY_ALIASES: Record<string, DiscoveryCategoryKey> = {
  ai: "tools",
  "هوش مصنوعی": "tools",
  "هوش‌مصنوعی": "tools",
  "artificial intelligence": "tools",
  productivity: "tools",
  "بهره‌وری": "tools",
  workflow: "tools",

  health: "services",
  "سلامت": "services",
  "سلامتی": "services",
  medical: "services",
  finance: "services",
  "مالی": "services",
  fintech: "services",
  "فین‌تک": "services",
  sales: "services",
  marketing: "services",
  "فروش و بازاریابی": "services",
  "بازاریابی": "services",
  other: "services",
  "سایر": "services",
  "متفرقه": "services",

  physical: "physical",
  websites: "websites",
  apps: "apps",
  tools: "tools",
  hardware: "hardware",
  services: "services",
  content: "content",
};

const CATEGORY_BY_NORMALIZED_VALUE = new Map<string, DiscoveryCategoryKey>();
for (const category of DISCOVERY_CATEGORIES) {
  for (const value of [category.key, category.label, ...category.aliases]) {
    const normalized = normalizePublicSearchText(value);
    if (normalized) CATEGORY_BY_NORMALIZED_VALUE.set(normalized, category.key);
  }
}
for (const [value, key] of Object.entries(LEGACY_CATEGORY_ALIASES)) {
  CATEGORY_BY_NORMALIZED_VALUE.set(normalizePublicSearchText(value), key);
}

export function normalizeSearchCategoryKey(value: unknown): CategoryKey | undefined {
  const normalized = normalizePublicSearchText(value);
  if (!normalized) return undefined;
  if (normalized === "all" || normalized === "همه") return "all";
  return CATEGORY_BY_NORMALIZED_VALUE.get(normalized);
}

export function searchCategoryKeyFromValue(value: unknown): DiscoveryCategoryKey {
  const normalized = normalizeSearchCategoryKey(value);
  return normalized && normalized !== "all" ? normalized : "services";
}

export function getSearchCategoryDefinition(key: DiscoveryCategoryKey) {
  return DISCOVERY_CATEGORIES.find((category) => category.key === key)!;
}

export function getSearchCategoryLabel(key: CategoryKey): string {
  return key === "all" ? "همه" : getSearchCategoryDefinition(key).label;
}

export function getSearchCategoryNormalizedAliases(key: DiscoveryCategoryKey): string[] {
  const category = getSearchCategoryDefinition(key);
  const legacyAliases = Object.entries(LEGACY_CATEGORY_ALIASES)
    .filter(([, mappedKey]) => mappedKey === key)
    .map(([value]) => value);
  return Array.from(
    new Set(
      [category.label, category.key, ...category.aliases, ...legacyAliases]
        .map((value) => normalizePublicSearchText(value))
        .filter(Boolean),
    ),
  );
}
