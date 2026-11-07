import type { Prisma } from "@prisma/client";

export const DIGITAL_PRODUCT_KINDS = [
  "website", "web", "saas", "mobile", "app", "application", "tool", "digital", "automation", "agent", "bot",
  // Public digital product kinds accepted by the product detail model.
  "ai", "plugin", "api", "mvp",
] as const;

export const DIGITAL_PRODUCT_CATEGORIES = [
  "وب‌سایت و SaaS", "اپلیکیشن موبایل", "ابزار دیجیتال",
] as const;

export const NON_DIGITAL_PRODUCT_KINDS = [
  "physical", "hardware", "service", "services",
] as const;

export const NON_DIGITAL_PRODUCT_CATEGORIES = [
  "محصول فیزیکی", "سخت‌افزار", "سخت افزار",
] as const;

function normalizeKind(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function normalizeCategory(value: string | null | undefined) {
  return (value ?? "").trim().replace(/\u200c/g, " ").replace(/\s+/g, " ");
}

export function isNonDigitalProduct(
  product: { kind?: string | null; category?: string | null },
): boolean {
  return NON_DIGITAL_PRODUCT_KINDS.some((kind) => kind === normalizeKind(product.kind))
    || NON_DIGITAL_PRODUCT_CATEGORIES.some((category) => normalizeCategory(category) === normalizeCategory(product.category));
}

export const DIGITAL_PUBLIC_PRODUCT_FILTER: Prisma.ProductWhereInput = {
  AND: [
    {
      OR: [
        { kind: null },
        { kind: { notIn: [...NON_DIGITAL_PRODUCT_KINDS], mode: "insensitive" } },
      ],
    },
    {
      OR: [
        { category: null },
        { category: { notIn: [...NON_DIGITAL_PRODUCT_CATEGORIES], mode: "insensitive" } },
      ],
    },
  ],
};

export const INDEXABLE_DIGITAL_PRODUCT_FILTER: Prisma.ProductWhereInput = {
  AND: [
    DIGITAL_PUBLIC_PRODUCT_FILTER,
    {
      OR: [
        { kind: { in: [...DIGITAL_PRODUCT_KINDS], mode: "insensitive" } },
        { category: { in: [...DIGITAL_PRODUCT_CATEGORIES], mode: "insensitive" } },
      ],
    },
  ],
};

export function isIndexableDigitalProduct(
  product: { kind?: string | null; category?: string | null },
): boolean {
  return !isNonDigitalProduct(product) && (
    DIGITAL_PRODUCT_KINDS.some((kind) => kind === normalizeKind(product.kind))
    || DIGITAL_PRODUCT_CATEGORIES.some((category) => normalizeCategory(category).toLowerCase()
      === normalizeCategory(product.category).toLowerCase())
  );
}
