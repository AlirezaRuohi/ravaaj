export type ProductLifecycleStage =
  | "active"
  | "beta"
  | "building"
  | "ready"
  | "launched"
  | "preorder"
  | "out-of-stock"
  | "prototype"
  | "stopped"
  | "unknown";

export type ProductDiscoveryKind = "website" | "app" | "digital" | "physical" | "hardware" | "service" | "unknown";
export const PRODUCT_LANDING_KIND_DB_VALUES = {
  website: ["website", "web", "saas"],
  app: ["mobile", "app", "application"],
  digital: ["tool", "digital", "ai", "plugin", "api", "mvp"],
  automation: ["automation"],
  agent: ["agent"],
  bot: ["bot"],
} as const;

export type ProductLandingKind = keyof typeof PRODUCT_LANDING_KIND_DB_VALUES;

export type ProductLifecycleStageLabel = "فعال" | "بتا" | "در حال ساخت" | "آماده استفاده" | "عرضه شده" | "آماده فروش" | "ناموجود" | "نمونه اولیه" | "متوقف" | "نامشخص";
export type ProductDiscoveryKindLabel = "وب‌سایت" | "اپلیکیشن" | "ابزار دیجیتال" | "محصول فیزیکی" | "سخت‌افزار" | "خدمات" | "نامشخص";

function normalizedText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeProductLifecycleStage(value: unknown): ProductLifecycleStage {
  const raw = normalizedText(value);
  const normalized = raw.toLowerCase();
  if (normalized === "active" || ["فعال", "آماده استفاده"].includes(raw)) return "active";
  if (normalized === "launched" || normalized === "released" || ["عرضه شده", "عرضه‌شده"].includes(raw)) return "launched";
  if (normalized === "beta" || normalized.includes("beta") || raw.includes("بتا") || raw.includes("آزمایشی")) return "beta";
  if (normalized === "prototype" || normalized.includes("prototype") || raw.includes("نمونه اولیه") || raw === "ایده اولیه") return "prototype";
  if (normalized === "preorder" || normalized.includes("preorder") || raw.includes("پیش‌فروش") || raw.includes("پیش فروش")) return "preorder";
  if (normalized === "out-of-stock" || raw.includes("ناموجود")) return "out-of-stock";
  if (normalized === "stopped" || normalized === "paused" || raw.includes("متوقف")) return "stopped";
  if (normalized === "ready" || normalized.includes("ready") || raw.includes("آماده عرضه") || raw.includes("آماده معرفی")) return "ready";
  if (normalized === "building" || normalized.includes("build") || raw.includes("در حال ساخت") || raw === "ساخت") return "building";
  return "unknown";
}

export function productLifecycleStageLabelFa(stage: ProductLifecycleStage): ProductLifecycleStageLabel {
  const labels: Record<ProductLifecycleStage, ProductLifecycleStageLabel> = {
    active: "فعال",
    beta: "بتا",
    building: "در حال ساخت",
    ready: "آماده استفاده",
    launched: "عرضه شده",
    preorder: "آماده فروش",
    "out-of-stock": "ناموجود",
    prototype: "نمونه اولیه",
    stopped: "متوقف",
    unknown: "نامشخص",
  };
  return labels[stage];
}

export const PRODUCT_DISCOVERY_KIND_DB_VALUES: Record<Exclude<ProductDiscoveryKind, "unknown">, readonly string[]> = {
  website: ["website", "web", "saas"],
  app: ["mobile", "app", "application"],
  digital: ["tool", "digital", "automation", "agent", "bot", "ai", "plugin", "api", "mvp"],
  physical: ["physical"],
  hardware: ["hardware"],
  service: ["service", "services"],
};

export const PRODUCT_DISCOVERY_KIND_CATEGORY_VALUES: Record<Exclude<ProductDiscoveryKind, "unknown">, readonly string[]> = {
  website: ["وب‌سایت و SaaS", "خدمات"],
  app: ["اپلیکیشن موبایل"],
  digital: ["ابزار دیجیتال"],
  physical: ["محصول فیزیکی"],
  hardware: ["سخت‌افزار"],
  service: ["خدمات"],
};

export function normalizeProductDiscoveryKind(value: unknown): ProductDiscoveryKind {
  const normalized = normalizedText(value).toLowerCase();
  for (const [kind, aliases] of Object.entries(PRODUCT_DISCOVERY_KIND_DB_VALUES) as Array<[Exclude<ProductDiscoveryKind, "unknown">, readonly string[]]>) {
    if (aliases.includes(normalized)) return kind;
  }
  return "unknown";
}

export function resolveProductDiscoveryKind(kindValue: unknown, categoryValue?: unknown): ProductDiscoveryKind {
  const category = normalizedText(categoryValue).toLowerCase();
  for (const [kind, aliases] of Object.entries(PRODUCT_DISCOVERY_KIND_CATEGORY_VALUES) as Array<[Exclude<ProductDiscoveryKind, "unknown">, readonly string[]]>) {
    if (aliases.some((alias) => alias.toLowerCase() === category)) return kind;
  }
  return normalizeProductDiscoveryKind(kindValue);
}

export function productDiscoveryKindLabelFa(kind: ProductDiscoveryKind): ProductDiscoveryKindLabel {
  const labels: Record<ProductDiscoveryKind, ProductDiscoveryKindLabel> = {
    website: "وب‌سایت",
    app: "اپلیکیشن",
    digital: "ابزار دیجیتال",
    physical: "محصول فیزیکی",
    hardware: "سخت‌افزار",
    service: "خدمات",
    unknown: "نامشخص",
  };
  return labels[kind];
}

export function productSearchStatusGroup(stage: ProductLifecycleStage, hasDemo = false) {
  if (hasDemo || stage === "beta" || stage === "prototype") return "testable" as const;
  if (stage === "building") return "building" as const;
  if (stage === "active" || stage === "ready" || stage === "launched" || stage === "preorder") return "ready" as const;
  return undefined;
}
