export const PRODUCT_PUBLICATION_TERMS_VERSION = "2026-10-02";
export const PRODUCT_MAX_TAGS = 3;

export const PRODUCT_PRIMARY_KIND_OPTIONS = [
  { value: "website", label: "وب‌سایت", digital: true },
  { value: "app", label: "اپلیکیشن", digital: true },
  { value: "automation", label: "اتوماسیون", digital: true },
  { value: "agent", label: "ایجنت", digital: true },
  { value: "bot", label: "بات", digital: true },
] as const;

export const PRODUCT_SUBMISSION_KINDS = [
  ...PRODUCT_PRIMARY_KIND_OPTIONS,

  { value: "digital", label: "ابزار دیجیتال", digital: true },
  { value: "physical", label: "محصول فیزیکی", digital: false },
  { value: "hardware", label: "سخت‌افزار", digital: false },
  { value: "service", label: "خدمات", digital: false },
] as const;

export type ProductSubmissionKind = (typeof PRODUCT_SUBMISSION_KINDS)[number]["value"];

export const PRODUCT_APPLICATION_CATEGORIES = [
  {
    key: "productivity-business",
    title: "بهره‌وری و مدیریت کسب‌وکار",
    aliases: ["productivity", "بهره‌وری", "مدیریت کسب‌وکار", "مدیریت کسب و کار"],
  },
  {
    key: "marketing-sales",
    title: "بازاریابی و فروش",
    aliases: ["marketing", "sales", "بازاریابی", "فروش", "فروش و بازاریابی"],
  },
  {
    key: "development-product",
    title: "برنامه‌نویسی و ساخت محصول",
    aliases: ["development", "ابزار توسعه", "برنامه نویسی", "برنامه‌نویسی", "ساخت محصول"],
  },
  {
    key: "design-content",
    title: "طراحی و تولید محتوا",
    aliases: ["design", "طراحی", "تولید محتوا"],
  },
  {
    key: "finance-accounting",
    title: "مالی و حسابداری",
    aliases: ["finance", "مالی", "حسابداری"],
  },
  {
    key: "education-learning",
    title: "آموزش و یادگیری",
    aliases: ["education", "آموزش", "یادگیری"],
  },
] as const;

export type ProductApplicationCategoryKey = (typeof PRODUCT_APPLICATION_CATEGORIES)[number]["key"];
export type ProductApplicationCategoryTitle = (typeof PRODUCT_APPLICATION_CATEGORIES)[number]["title"];

export const PRODUCT_PRIMARY_CATEGORIES = [
  "کسب‌وکار و بهره‌وری",
  "بازاریابی و فروش",
  "برنامه‌نویسی و فناوری",
  "طراحی و تولید محتوا",
  "آموزش و یادگیری",
  "مالی و حسابداری",
  "سلامت و سبک زندگی",
  "بازی و سرگرمی",
  "ارتباطات و شبکه‌های اجتماعی",
  "ابزارها و خدمات آنلاین",
] as const;

export type ProductPrimaryCategoryTitle = (typeof PRODUCT_PRIMARY_CATEGORIES)[number];
export type ProductSubmissionCategoryTitle = ProductPrimaryCategoryTitle | ProductApplicationCategoryTitle;

export const PRODUCT_SUBMISSION_CATEGORIES = [...PRODUCT_PRIMARY_CATEGORIES];

export const PRODUCT_SUBMISSION_STAGES = [
  "ایده اولیه",
  "در حال ساخت",
  "نسخه آزمایشی",
  "آماده عرضه",
  "عرضه شده",
] as const;

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function resolveProductApplicationCategory(value: unknown): ProductApplicationCategoryTitle | undefined {
  const raw = clean(value);
  if (!raw) return undefined;
  const normalized = raw.toLocaleLowerCase("fa-IR");
  for (const category of PRODUCT_APPLICATION_CATEGORIES) {
    if (category.title.toLocaleLowerCase("fa-IR") === normalized || category.key === normalized) return category.title;
    if ((category.aliases as readonly string[]).some((alias) => alias.toLocaleLowerCase("fa-IR") === normalized)) return category.title;
  }
  return undefined;
}

export function isProductSubmissionCategory(value: unknown): value is ProductSubmissionCategoryTitle {
  const category = clean(value);
  return PRODUCT_SUBMISSION_CATEGORIES.some((title) => title === category)
    || Boolean(resolveProductApplicationCategory(category));
}

export function resolveProductSubmissionKind(value: unknown, legacyCategory?: unknown): ProductSubmissionKind | undefined {
  const raw = clean(value).toLowerCase();
  const aliases: Record<string, ProductSubmissionKind> = {
    app: "app",
    application: "app",
    mobile: "app",
    "اپلیکیشن": "app",
    automation: "automation",
    "اتوماسیون": "automation",
    agent: "agent",
    "ایجنت": "agent",
    bot: "bot",
    "بات": "bot",
    "اپلیکیشن موبایل": "app",
    website: "website",
    web: "website",
    saas: "website",
    "وب‌سایت و saas": "website",
    "وب سایت و saas": "website",
    digital: "digital",
    tool: "digital",
    tools: "digital",
    "ابزار دیجیتال": "digital",
    physical: "physical",
    "محصول فیزیکی": "physical",
    hardware: "hardware",
    "سخت‌افزار": "hardware",
    "سخت افزار": "hardware",
    service: "service",
    services: "service",
    "خدمات": "service",
  };
  if (raw && aliases[raw]) return aliases[raw];

  const legacy = clean(legacyCategory).toLowerCase();
  return legacy ? aliases[legacy] : undefined;
}

export function isProductSubmissionKind(value: unknown): value is ProductSubmissionKind {
  return Boolean(resolveProductSubmissionKind(value));
}

export function isDigitalProductSubmissionKind(value: unknown) {
  const kind = resolveProductSubmissionKind(value);
  return kind === "app" || kind === "website" || kind === "digital" || kind === "automation" || kind === "agent" || kind === "bot";
}

export function productSubmissionKindLabel(value: unknown) {
  const kind = resolveProductSubmissionKind(value);
  return PRODUCT_SUBMISSION_KINDS.find((item) => item.value === kind)?.label ?? "نامشخص";
}

export function isProductSubmissionStage(value: unknown): value is (typeof PRODUCT_SUBMISSION_STAGES)[number] {
  return typeof value === "string" && (PRODUCT_SUBMISSION_STAGES as readonly string[]).includes(value.trim());
}
