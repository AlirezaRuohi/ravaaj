export type ProductLifecycleStage =
  | "active"
  | "beta"
  | "building"
  | "ready"
  | "preorder"
  | "out-of-stock"
  | "prototype"
  | "stopped"
  | "unknown";

export type ProductDiscoveryKind = "website" | "app" | "digital" | "physical" | "unknown";
export type ProductLifecycleStageLabel = "فعال" | "بتا" | "در حال ساخت" | "آماده استفاده" | "آماده فروش" | "ناموجود" | "نمونه اولیه" | "متوقف" | "نامشخص";
export type ProductDiscoveryKindLabel = "وب‌سایت" | "اپلیکیشن" | "ابزار دیجیتال" | "محصول فیزیکی" | "نامشخص";

function normalizedText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeProductLifecycleStage(value: unknown): ProductLifecycleStage {
  const raw = normalizedText(value);
  const normalized = raw.toLowerCase();
  if (normalized === "active" || ["فعال", "آماده استفاده"].includes(raw)) return "active";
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
    preorder: "آماده فروش",
    "out-of-stock": "ناموجود",
    prototype: "نمونه اولیه",
    stopped: "متوقف",
    unknown: "نامشخص",
  };
  return labels[stage];
}

export function normalizeProductDiscoveryKind(value: unknown): ProductDiscoveryKind {
  const normalized = normalizedText(value).toLowerCase();
  if (["website", "web", "saas"].includes(normalized)) return "website";
  if (["mobile", "app", "application"].includes(normalized)) return "app";
  if (["tool", "digital"].includes(normalized)) return "digital";
  if (["physical", "hardware"].includes(normalized)) return "physical";
  return "unknown";
}

export function productDiscoveryKindLabelFa(kind: ProductDiscoveryKind): ProductDiscoveryKindLabel {
  const labels: Record<ProductDiscoveryKind, ProductDiscoveryKindLabel> = {
    website: "وب‌سایت",
    app: "اپلیکیشن",
    digital: "ابزار دیجیتال",
    physical: "محصول فیزیکی",
    unknown: "نامشخص",
  };
  return labels[kind];
}

export function productSearchStatusGroup(stage: ProductLifecycleStage, hasDemo = false) {
  if (hasDemo || stage === "beta" || stage === "prototype") return "testable" as const;
  if (stage === "building") return "building" as const;
  if (stage === "active" || stage === "ready" || stage === "preorder") return "ready" as const;
  return undefined;
}
