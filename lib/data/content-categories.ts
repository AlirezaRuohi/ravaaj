import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";

export const CONTENT_CATEGORY_ENTITY = "contentCategory";
export const CONTENT_CATEGORY_SCOPES = ["product", "need", "idea", "campaign"] as const;
export type ContentCategoryScope = (typeof CONTENT_CATEGORY_SCOPES)[number];

export type ContentCategory = {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  aliases: string[];
  scopes: ContentCategoryScope[];
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type ContentCategoryUsage = {
  products: number;
  needs: number;
  ideas: number;
  campaigns: number;
  total: number;
};

export type ContentCategoryWithUsage = ContentCategory & { usage: ContentCategoryUsage };

type AuditContext = {
  actorAdminId?: string;
  actorEmail?: string;
  ipAddress?: string;
  userAgent?: string;
};

type CategoryInput = {
  slug?: unknown;
  title?: unknown;
  description?: unknown;
  image?: unknown;
  aliases?: unknown;
  scopes?: unknown;
  sortOrder?: unknown;
  isActive?: unknown;
};

const DEFAULT_CATEGORIES: Array<Omit<ContentCategory, "id">> = [
  {
    slug: "mobile-apps",
    title: "اپلیکیشن موبایل",
    description: "اپلیکیشن‌ها و تجربه‌هایی که برای موبایل ساخته شده‌اند.",
    image: "/images/categories/apps.png",
    aliases: ["اپلیکیشن", "اپ", "موبایل"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 10,
    isActive: true,
  },
  {
    slug: "web",
    title: "وب‌سایت و SaaS",
    description: "سرویس‌های آنلاین، نرم‌افزارهای اشتراکی و محصول‌هایی که روی وب استفاده می‌شوند.",
    image: "/images/categories/websites.png",
    aliases: ["SaaS", "وب", "وب‌سایت", "وب سایت", "وبسایت"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 20,
    isActive: true,
  },
  {
    slug: "digital-tools",
    title: "ابزار دیجیتال",
    description: "ابزارهای نرم‌افزاری برای کار، ساخت، تحلیل و انجام بهتر کارهای روزمره.",
    image: "/images/categories/tools.png",
    aliases: ["ابزار", "فناوری", "تکنولوژی", "Digital Tools"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 30,
    isActive: true,
  },
  {
    slug: "services",
    title: "خدمات",
    description: "خدمات تخصصی، سرویس‌ها و کسب‌وکارهایی که یک مسئله را به‌صورت خدماتی حل می‌کنند.",
    image: "",
    aliases: ["خدمت", "سرویس", "کسب‌وکار", "کسب و کار"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 40,
    isActive: true,
  },
  {
    slug: "health",
    title: "سلامت",
    description: "محصول‌ها، نیازها و سرویس‌های مرتبط با سلامت و مراقبت.",
    image: "",
    aliases: ["پزشکی", "Health"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 50,
    isActive: true,
  },
  {
    slug: "finance",
    title: "مالی",
    description: "محصول‌های مالی، پرداخت، حسابداری و ابزارهای مدیریت پول.",
    image: "/images/categories/physical.png",
    aliases: ["فین‌تک", "Fintech", "پرداخت", "حسابداری"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 60,
    isActive: true,
  },
  {
    slug: "marketing",
    title: "فروش و بازاریابی",
    description: "ابزارها و سرویس‌های جذب کاربر، فروش، محتوا و بهتر دیده‌شدن کسب‌وکار.",
    image: "/images/categories/articles.png",
    aliases: ["فروش", "بازاریابی", "مارکتینگ", "Marketing"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 70,
    isActive: true,
  },
  {
    slug: "productivity",
    title: "بهره‌وری",
    description: "ابزارهای مدیریت کار، زمان، تیم و جریان روزمره کار.",
    image: "/images/categories/apps.png",
    aliases: ["بهره وری", "Productivity", "مدیریت کار"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 80,
    isActive: true,
  },
  {
    slug: "other",
    title: "سایر",
    description: "محتواهایی که در دسته‌های تخصصی دیگر قرار نمی‌گیرند.",
    image: "",
    aliases: ["دیگر", "Other"],
    scopes: ["product", "need", "idea", "campaign"],
    sortOrder: 90,
    isActive: true,
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function normalizeCategorySlug(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function normalizeText(value: unknown, max: number): string {
  return String(value ?? "").normalize("NFKC").trim().slice(0, max);
}

function normalizeAliases(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(/[،,\n]/g);
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const text = normalizeText(item, 80);
    const key = text.toLocaleLowerCase("fa-IR");
    if (!text || seen.has(key)) continue;
    seen.add(key);
    result.push(text);
    if (result.length >= 20) break;
  }
  return result;
}

function normalizeScopes(value: unknown): ContentCategoryScope[] {
  const raw = Array.isArray(value) ? value : [];
  const scopes = CONTENT_CATEGORY_SCOPES.filter((scope) => raw.includes(scope));
  return scopes.length ? scopes : [...CONTENT_CATEGORY_SCOPES];
}

function normalizeSortOrder(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 100;
  return Math.max(0, Math.min(10_000, Math.floor(numeric)));
}

function normalizeCategoryData(value: unknown, fallback: Partial<ContentCategory> = {}): ContentCategory {
  const data = asRecord(value);
  const slug = normalizeCategorySlug(data.slug ?? fallback.slug);
  return {
    id: normalizeText(data.id ?? fallback.id, 120) || `category-${slug || randomUUID()}`,
    slug,
    title: normalizeText(data.title ?? fallback.title, 100),
    description: normalizeText(data.description ?? fallback.description, 600),
    image: normalizeText(data.image ?? fallback.image, 500),
    aliases: normalizeAliases(data.aliases ?? fallback.aliases),
    scopes: normalizeScopes(data.scopes ?? fallback.scopes),
    sortOrder: normalizeSortOrder(data.sortOrder ?? fallback.sortOrder),
    isActive: typeof data.isActive === "boolean" ? data.isActive : (fallback.isActive ?? true),
    createdAt: normalizeText(data.createdAt ?? fallback.createdAt, 80) || undefined,
    updatedAt: normalizeText(data.updatedAt ?? fallback.updatedAt, 80) || undefined,
    updatedBy: normalizeText(data.updatedBy ?? fallback.updatedBy, 160) || undefined,
  };
}

function validateCategory(category: ContentCategory) {
  if (category.slug.length < 2) throw new Error("اسلاگ دسته‌بندی باید حداقل ۲ کاراکتر باشد.");
  if (category.title.length < 2) throw new Error("عنوان دسته‌بندی باید حداقل ۲ کاراکتر باشد.");
  if (!category.scopes.length) throw new Error("حداقل یک نوع محتوا باید برای دسته‌بندی انتخاب شود.");
}

function categoryKeys(category: Pick<ContentCategory, "slug" | "title" | "aliases">) {
  return Array.from(new Set(
    [category.slug, category.title, ...category.aliases]
      .map((value) => String(value ?? "").trim())
      .filter(Boolean),
  ));
}

function fromAdminRecord(record: {
  recordId: string;
  data: unknown;
  status: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ContentCategory {
  const category = normalizeCategoryData(record.data, {
    id: record.recordId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    isActive: record.status !== "inactive" && record.status !== "removed",
  });
  return { ...category, isActive: record.status === "removed" ? false : category.isActive };
}

export async function ensureDefaultContentCategories(ctx?: AuditContext) {
  const count = await prisma.adminRecord.count({ where: { entity: CONTENT_CATEGORY_ENTITY } });
  if (count > 0) return;

  const now = new Date().toISOString();
  await prisma.$transaction(DEFAULT_CATEGORIES.map((category) => {
    const id = `category-${category.slug}`;
    const data: ContentCategory = {
      id,
      ...category,
      createdAt: now,
      updatedAt: now,
      updatedBy: ctx?.actorEmail ?? ctx?.actorAdminId ?? "system",
    };
    return prisma.adminRecord.upsert({
      where: { entity_recordId: { entity: CONTENT_CATEGORY_ENTITY, recordId: id } },
      create: {
        entity: CONTENT_CATEGORY_ENTITY,
        recordId: id,
        data,
        status: "active",
        riskLevel: "low",
      },
      update: {},
    });
  }));
}

async function rawCategoryRecords() {
  return prisma.adminRecord.findMany({
    where: { entity: CONTENT_CATEGORY_ENTITY },
    orderBy: [{ createdAt: "asc" }],
  });
}

export async function listContentCategories(options: { includeInactive?: boolean; ensureDefaults?: boolean } = {}) {
  if (options.ensureDefaults) await ensureDefaultContentCategories();
  const records = await rawCategoryRecords();
  if (!records.length) {
    return DEFAULT_CATEGORIES
      .filter((category) => options.includeInactive || category.isActive)
      .map((category) => ({ id: `category-${category.slug}`, ...category } satisfies ContentCategory));
  }

  return records
    .filter((record) => record.status !== "removed")
    .map(fromAdminRecord)
    .filter((category) => options.includeInactive || category.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "fa"));
}

export async function getContentCategoryBySlug(slug: string, options: { includeInactive?: boolean } = {}) {
  const normalized = normalizeCategorySlug(slug);
  const categories = await listContentCategories({ includeInactive: options.includeInactive });
  return categories.find((category) => category.slug === normalized) ?? null;
}

export async function getContentCategoryUsage(category: ContentCategory): Promise<ContentCategoryUsage> {
  const keys = categoryKeys(category);
  if (!keys.length) return { products: 0, needs: 0, ideas: 0, campaigns: 0, total: 0 };

  const [products, needGroups, campaignRows] = await Promise.all([
    prisma.product.count({ where: { category: { in: keys } } }),
    prisma.need.groupBy({
      by: ["contentKind"],
      where: { category: { in: keys } },
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
      SELECT COUNT(*)::int AS "count"
      FROM "campaigns"
      WHERE COALESCE("metadata"->>'category', '') IN (${Prisma.join(keys)})
    `),
  ]);

  let needs = 0;
  let ideas = 0;
  for (const group of needGroups) {
    if (String(group.contentKind).toLowerCase() === "idea") ideas += group._count._all;
    else needs += group._count._all;
  }

  const campaigns = Number(campaignRows[0]?.count ?? 0);
  return {
    products,
    needs,
    ideas,
    campaigns,
    total: products + needs + ideas + campaigns,
  };
}

export async function listContentCategoriesWithUsage(options: { includeInactive?: boolean } = {}) {
  const categories = await listContentCategories({ includeInactive: options.includeInactive, ensureDefaults: true });
  return Promise.all(categories.map(async (category) => ({
    ...category,
    usage: await getContentCategoryUsage(category),
  })));
}

async function findCategoryRecordById(id: string) {
  return prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: CONTENT_CATEGORY_ENTITY, recordId: id } },
  });
}

async function assertUniqueSlug(slug: string, exceptId?: string) {
  const categories = await listContentCategories({ includeInactive: true, ensureDefaults: true });
  const duplicate = categories.find((category) => category.slug === slug && category.id !== exceptId);
  if (duplicate) throw new Error("این اسلاگ قبلاً برای یک دسته‌بندی دیگر استفاده شده است.");
}

export async function createContentCategory(input: CategoryInput, ctx: AuditContext) {
  await ensureDefaultContentCategories(ctx);
  const now = new Date().toISOString();
  const category = normalizeCategoryData(input, {
    id: `category-${randomUUID()}`,
    sortOrder: 100,
    isActive: true,
    scopes: [...CONTENT_CATEGORY_SCOPES],
    createdAt: now,
    updatedAt: now,
    updatedBy: ctx.actorEmail ?? ctx.actorAdminId ?? "admin",
  });
  validateCategory(category);
  await assertUniqueSlug(category.slug);

  await prisma.adminRecord.create({
    data: {
      entity: CONTENT_CATEGORY_ENTITY,
      recordId: category.id,
      data: category,
      status: category.isActive ? "active" : "inactive",
      riskLevel: "low",
    },
  });
  await writeAdminAudit(ctx, {
    actionType: "content_category_create",
    targetEntity: CONTENT_CATEGORY_ENTITY,
    targetId: category.id,
    before: null,
    after: category,
    reason: `ساخت دسته‌بندی ${category.title}`,
  });
  return category;
}

export async function updateContentCategory(id: string, input: CategoryInput, ctx: AuditContext) {
  await ensureDefaultContentCategories(ctx);
  const record = await findCategoryRecordById(id);
  if (!record || record.status === "removed") throw new Error("دسته‌بندی پیدا نشد.");

  const before = fromAdminRecord(record);
  const now = new Date().toISOString();
  const category = normalizeCategoryData({ ...before, ...input }, before);
  category.id = before.id;
  category.createdAt = before.createdAt;
  category.updatedAt = now;
  category.updatedBy = ctx.actorEmail ?? ctx.actorAdminId ?? "admin";

  const historicalAliases = [before.title, before.slug, ...before.aliases]
    .filter((value) => value !== category.title && value !== category.slug);
  category.aliases = normalizeAliases([...category.aliases, ...historicalAliases]);

  validateCategory(category);
  await assertUniqueSlug(category.slug, id);

  await prisma.adminRecord.update({
    where: { entity_recordId: { entity: CONTENT_CATEGORY_ENTITY, recordId: id } },
    data: {
      data: category,
      status: category.isActive ? "active" : "inactive",
      riskLevel: "low",
    },
  });
  await writeAdminAudit(ctx, {
    actionType: "content_category_update",
    targetEntity: CONTENT_CATEGORY_ENTITY,
    targetId: id,
    before,
    after: category,
    reason: `ویرایش دسته‌بندی ${category.title}`,
  });
  return category;
}

export async function deleteContentCategory(id: string, ctx: AuditContext) {
  await ensureDefaultContentCategories(ctx);
  const record = await findCategoryRecordById(id);
  if (!record || record.status === "removed") throw new Error("دسته‌بندی پیدا نشد.");

  const before = fromAdminRecord(record);
  const usage = await getContentCategoryUsage(before);
  if (usage.total > 0) {
    const error = new Error(`این دسته‌بندی روی ${usage.total} محتوا استفاده شده است. ابتدا آن را غیرفعال یا محتوای وابسته را منتقل کنید.`);
    Object.assign(error, { code: "CATEGORY_IN_USE", usage });
    throw error;
  }

  const removedAt = new Date().toISOString();
  const after = {
    ...before,
    isActive: false,
    updatedAt: removedAt,
    updatedBy: ctx.actorEmail ?? ctx.actorAdminId ?? "admin",
  };
  await prisma.adminRecord.update({
    where: { entity_recordId: { entity: CONTENT_CATEGORY_ENTITY, recordId: id } },
    data: { status: "removed", data: { ...after, removedAt } },
  });
  await writeAdminAudit(ctx, {
    actionType: "content_category_delete",
    targetEntity: CONTENT_CATEGORY_ENTITY,
    targetId: id,
    before,
    after,
    reason: `حذف دسته‌بندی ${before.title}`,
  });
  return { id, usage };
}

export function filterCategoriesForScope(categories: ContentCategory[], scope?: ContentCategoryScope | null) {
  if (!scope) return categories;
  return categories.filter((category) => category.scopes.includes(scope));
}
