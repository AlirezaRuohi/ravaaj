import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { blogArticles, blogCategories, type BlogArticle, type BlogArticleSection, type BlogCategoryKey } from "@/app/blog/articles";
import { getBlogArticleImagePath, getBlogArticlePublishedAt } from "@/app/blog/articleSeo";
import { appendAdminAudit, type AdminAuditContext } from "@/lib/admin/audit-service";
import { prisma } from "@/lib/db/prisma";

export const BLOG_ARTICLE_ENTITY = "blogArticle";
export const BLOG_CATEGORY_KEYS = ["product", "marketing", "users", "growth", "operations"] as const;
export const BLOG_ADMIN_STATUSES = ["draft", "published", "paused"] as const;
const BLOG_STORED_STATUSES = ["draft", "published", "paused", "removed"] as const;

export type BlogManagedStatus = (typeof BLOG_STORED_STATUSES)[number];
export type BlogContentLink = { label: string; url: string };
export type BlogContentSection = BlogArticleSection & { links: BlogContentLink[] };

export type PublicBlogArticle = Omit<BlogArticle, "sections"> & {
  id: string;
  source: "legacy" | "managed";
  status: BlogManagedStatus;
  legacySlug?: string;
  readTimeMinutes: number;
  sections: BlogContentSection[];
  coverImage: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  publishedAt: string;
  updatedAt: string;
};

const urlSchema = z.string().trim().max(1000).refine(
  (value) => !value || value.startsWith("/") || /^https?:\/\//i.test(value),
  "لینک باید با / یا http/https شروع شود.",
);

const linkSchema = z.object({
  label: z.string().trim().min(1).max(120),
  url: urlSchema.refine(Boolean, "آدرس لینک الزامی است."),
}).strict();

const sectionSchema = z.object({
  heading: z.string().trim().max(180).optional().default(""),
  paragraphs: z.array(z.string().trim().min(1).max(6000)).min(1).max(30),
  links: z.array(linkSchema).max(12).optional().default([]),
}).strict();

export const blogArticleCreateSchema = z.object({
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().min(2).max(160),
  excerpt: z.string().trim().min(20).max(600),
  categoryKey: z.enum(BLOG_CATEGORY_KEYS),
  readTimeMinutes: z.number().int().min(1).max(90).default(5),
  coverImage: urlSchema.optional().default(""),
  sections: z.array(sectionSchema).min(1).max(40),
  seoTitle: z.string().trim().max(180).optional().default(""),
  seoDescription: z.string().trim().max(320).optional().default(""),
  seoKeywords: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  status: z.enum(BLOG_STORED_STATUSES).optional().default("draft"),
}).strict();

export const blogArticleUpdateSchema = blogArticleCreateSchema.partial().strict();
export type BlogArticleWriteInput = z.infer<typeof blogArticleCreateSchema>;
export type BlogArticleUpdateInput = z.infer<typeof blogArticleUpdateSchema>;

type StoredArticleData = Omit<BlogArticleWriteInput, "status"> & {
  id: string;
  legacySlug?: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
};

type BlogRecord = {
  recordId: string;
  data: Prisma.JsonValue;
  status: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function normalizeBlogSlug(value: unknown) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 160);
}

function uniqueKeywords(values: string[]) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLocaleLowerCase("fa-IR");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function categoryFor(key: BlogCategoryKey) {
  return blogCategories.find((item) => item.key === key) ?? blogCategories[0];
}

function persianDigitsToLatin(value: string) {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  const ar = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const faIndex = fa.indexOf(digit);
    if (faIndex >= 0) return String(faIndex);
    return String(ar.indexOf(digit));
  });
}

function legacyReadMinutes(readTime: string) {
  const match = persianDigitsToLatin(readTime).match(/\d+/);
  return Math.max(1, Math.min(90, Number(match?.[0] ?? 5)));
}

function legacyArticle(article: BlogArticle): PublicBlogArticle {
  const publishedAt = getBlogArticlePublishedAt(article.slug);
  return {
    ...article,
    id: `legacy:${article.slug}`,
    source: "legacy",
    status: "published",
    readTimeMinutes: legacyReadMinutes(article.readTime),
    sections: article.sections.map((section) => ({ ...section, links: [] })),
    coverImage: "",
    seoTitle: article.title,
    seoDescription: article.excerpt,
    seoKeywords: [article.category, "مجله رواج", "ساخت محصول", "رواج"],
    publishedAt,
    updatedAt: publishedAt,
  };
}

function parseStoredArticle(record: BlogRecord): PublicBlogArticle | null {
  const raw = asObject(record.data);
  const parsed = blogArticleCreateSchema.safeParse({
    title: raw.title,
    slug: raw.slug,
    excerpt: raw.excerpt,
    categoryKey: raw.categoryKey,
    readTimeMinutes: raw.readTimeMinutes,
    coverImage: raw.coverImage ?? "",
    sections: raw.sections,
    seoTitle: raw.seoTitle ?? "",
    seoDescription: raw.seoDescription ?? "",
    seoKeywords: Array.isArray(raw.seoKeywords) ? raw.seoKeywords : [],
    status: BLOG_STORED_STATUSES.includes(String(record.status ?? raw.status) as BlogManagedStatus)
      ? String(record.status ?? raw.status)
      : "draft",
  });
  if (!parsed.success) return null;

  const slug = normalizeBlogSlug(parsed.data.slug);
  if (slug.length < 2) return null;
  const category = categoryFor(parsed.data.categoryKey);
  const publishedAt = typeof raw.publishedAt === "string" && raw.publishedAt
    ? raw.publishedAt
    : record.createdAt.toISOString();
  const legacySlug = typeof raw.legacySlug === "string" ? normalizeBlogSlug(raw.legacySlug) : undefined;

  return {
    id: record.recordId,
    source: "managed",
    status: parsed.data.status,
    legacySlug,
    slug,
    title: parsed.data.title,
    excerpt: parsed.data.excerpt,
    categoryKey: parsed.data.categoryKey,
    category: category.label,
    readTimeMinutes: parsed.data.readTimeMinutes,
    readTime: `${parsed.data.readTimeMinutes.toLocaleString("fa-IR")} دقیقه مطالعه`,
    publishedLabel: "مقاله رواج",
    sections: parsed.data.sections.map((section) => ({
      heading: section.heading || undefined,
      paragraphs: section.paragraphs,
      links: section.links,
    })),
    coverImage: parsed.data.coverImage,
    seoTitle: parsed.data.seoTitle || parsed.data.title,
    seoDescription: parsed.data.seoDescription || parsed.data.excerpt,
    seoKeywords: uniqueKeywords(parsed.data.seoKeywords.length
      ? parsed.data.seoKeywords
      : [category.label, "مجله رواج", "ساخت محصول", "رواج"]),
    publishedAt,
    updatedAt: record.updatedAt.toISOString(),
  };
}

async function managedRecords() {
  return prisma.adminRecord.findMany({
    where: { entity: BLOG_ARTICLE_ENTITY },
    orderBy: [{ updatedAt: "desc" }],
  });
}

function managedArticlesFromRows(rows: BlogRecord[]) {
  return rows.map(parseStoredArticle).filter((article): article is PublicBlogArticle => Boolean(article));
}

function shadowedLegacySlugs(managed: PublicBlogArticle[]) {
  const shadowed = new Set<string>();
  for (const article of managed) {
    shadowed.add(article.slug);
    if (article.legacySlug) shadowed.add(article.legacySlug);
  }
  return shadowed;
}

export function getBlogArticleCoverPath(article: Pick<PublicBlogArticle, "slug" | "coverImage">) {
  return article.coverImage.trim() || getBlogArticleImagePath(article.slug);
}

export async function listPublishedBlogArticles(): Promise<PublicBlogArticle[]> {
  try {
    const managed = managedArticlesFromRows(await managedRecords());
    const shadowed = shadowedLegacySlugs(managed);
    const publishedManaged = managed
      .filter((article) => article.status === "published")
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    const legacy = blogArticles
      .filter((article) => !shadowed.has(article.slug))
      .map(legacyArticle);
    return [...publishedManaged, ...legacy];
  } catch (error) {
    console.error("[blog] managed article discovery failed; refusing stale legacy fallback", error);
    throw error;
  }
}

export async function getPublicBlogArticleBySlug(slugValue: string): Promise<PublicBlogArticle | null> {
  const slug = normalizeBlogSlug(slugValue);
  try {
    const managed = managedArticlesFromRows(await managedRecords());
    const exact = managed.find((article) => article.slug === slug);
    if (exact) return exact.status === "published" ? exact : null;
    if (managed.some((article) => article.legacySlug === slug)) return null;
  } catch (error) {
    console.error("[blog] managed article lookup failed; refusing stale legacy fallback", error);
    throw error;
  }
  const legacy = blogArticles.find((article) => article.slug === slug);
  return legacy ? legacyArticle(legacy) : null;
}

export async function listAdminBlogArticles(): Promise<PublicBlogArticle[]> {
  const managed = managedArticlesFromRows(await managedRecords());
  const shadowed = shadowedLegacySlugs(managed);
  const activeManaged = managed.filter((article) => article.status !== "removed");
  const legacy = blogArticles
    .filter((article) => !shadowed.has(article.slug))
    .map(legacyArticle);
  return [...activeManaged, ...legacy];
}

export async function getAdminBlogArticle(idValue: string): Promise<PublicBlogArticle | null> {
  const id = decodeURIComponent(idValue);
  if (id.startsWith("legacy:")) {
    const slug = normalizeBlogSlug(id.slice("legacy:".length));
    const managed = managedArticlesFromRows(await managedRecords());
    const adopted = managed.find((article) => article.legacySlug === slug || article.slug === slug);
    if (adopted) return adopted.status === "removed" ? null : adopted;
    const legacy = blogArticles.find((article) => article.slug === slug);
    return legacy ? legacyArticle(legacy) : null;
  }
  const record = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: BLOG_ARTICLE_ENTITY, recordId: id } },
  });
  if (!record) return null;
  return parseStoredArticle(record);
}

function storedDataFromInput(
  id: string,
  input: BlogArticleWriteInput,
  options: { legacySlug?: string; previous?: StoredArticleData; actor?: string },
): StoredArticleData {
  const now = new Date().toISOString();
  const slug = normalizeBlogSlug(input.slug);
  if (slug.length < 2) throw new Error("اسلاگ مقاله معتبر نیست.");
  const publishedAt = input.status === "published"
    ? options.previous?.publishedAt || now
    : options.previous?.publishedAt ?? null;
  return {
    id,
    legacySlug: options.legacySlug || options.previous?.legacySlug,
    title: input.title,
    slug,
    excerpt: input.excerpt,
    categoryKey: input.categoryKey,
    readTimeMinutes: input.readTimeMinutes,
    coverImage: input.coverImage,
    sections: input.sections,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    seoKeywords: uniqueKeywords(input.seoKeywords),
    publishedAt,
    createdAt: options.previous?.createdAt || now,
    updatedAt: now,
    updatedBy: options.actor,
  };
}

function articleToWriteInput(article: PublicBlogArticle): BlogArticleWriteInput {
  return {
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    categoryKey: article.categoryKey,
    readTimeMinutes: article.readTimeMinutes,
    coverImage: article.coverImage,
    sections: article.sections.map((section) => ({
      heading: section.heading ?? "",
      paragraphs: section.paragraphs,
      links: section.links,
    })),
    seoTitle: article.seoTitle,
    seoDescription: article.seoDescription,
    seoKeywords: article.seoKeywords,
    status: article.status,
  };
}

function storedDataFromRecord(record: BlogRecord): StoredArticleData | undefined {
  const raw = asObject(record.data);
  const article = parseStoredArticle(record);
  if (!article) return undefined;
  return {
    id: record.recordId,
    legacySlug: article.legacySlug,
    ...articleToWriteInput(article),
    publishedAt: typeof raw.publishedAt === "string" ? raw.publishedAt : null,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : record.createdAt.toISOString(),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : record.updatedAt.toISOString(),
    updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : undefined,
  };
}

async function assertUniqueSlug(
  tx: Prisma.TransactionClient,
  slugValue: string,
  exceptId?: string,
) {
  const slug = normalizeBlogSlug(slugValue);
  const rows = await tx.adminRecord.findMany({
    where: { entity: BLOG_ARTICLE_ENTITY, recordId: exceptId ? { not: exceptId } : undefined },
    orderBy: [{ updatedAt: "desc" }],
  });
  const duplicate = rows
    .map(parseStoredArticle)
    .find((article) => article && article.status !== "removed" && article.slug === slug);
  if (duplicate) throw new Error("این اسلاگ قبلاً برای مقاله دیگری استفاده شده است.");
  const legacy = blogArticles.find((article) => article.slug === slug);
  if (legacy && `legacy:${legacy.slug}` !== exceptId) {
    const adopted = rows
      .map(parseStoredArticle)
      .find((article) => article?.legacySlug === legacy.slug);
    if (!adopted) throw new Error("این اسلاگ متعلق به یکی از مقاله‌های فعلی مجله است. همان مقاله را از پنل ویرایش کنید.");
  }
}

function actorLabel(context: AdminAuditContext) {
  return context.actorEmail ?? context.actorAdminId ?? "admin";
}

function toJson(value: StoredArticleData): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function createBlogArticle(
  rawInput: unknown,
  context: AdminAuditContext,
) {
  const input = blogArticleCreateSchema.parse(rawInput);
  const id = `BLOG-${randomUUID()}`;
  return prisma.$transaction(async (tx) => {
    await assertUniqueSlug(tx, input.slug);
    const data = storedDataFromInput(id, input, { actor: actorLabel(context) });
    const created = await tx.adminRecord.create({
      data: {
        entity: BLOG_ARTICLE_ENTITY,
        recordId: id,
        data: toJson(data),
        status: input.status,
        riskLevel: "low",
      },
    });
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.create",
      targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: id,
      after: data,
    });
    return parseStoredArticle(created);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function updateBlogArticle(
  idValue: string,
  rawChanges: unknown,
  context: AdminAuditContext,
) {
  const id = decodeURIComponent(idValue);
  const changes = blogArticleUpdateSchema.parse(rawChanges);

  if (id.startsWith("legacy:")) {
    const legacySlug = normalizeBlogSlug(id.slice("legacy:".length));
    const legacy = blogArticles.find((article) => article.slug === legacySlug);
    if (!legacy) throw new Error("مقاله پیدا نشد.");
    const base = legacyArticle(legacy);
    const merged = blogArticleCreateSchema.parse({ ...articleToWriteInput(base), ...changes });
    const newId = `BLOG-${randomUUID()}`;
    return prisma.$transaction(async (tx) => {
      const existingRows = await tx.adminRecord.findMany({ where: { entity: BLOG_ARTICLE_ENTITY } });
      const alreadyAdopted = existingRows
        .map(parseStoredArticle)
        .find((article) => article?.legacySlug === legacySlug);
      if (alreadyAdopted) throw new Error("این مقاله قبلاً وارد مدیریت محتوای پنل شده است. صفحه را تازه‌سازی کنید.");
      await assertUniqueSlug(tx, merged.slug, id);
      const data = storedDataFromInput(newId, merged, {
        legacySlug,
        actor: actorLabel(context),
        previous: {
          ...storedDataFromInput(newId, articleToWriteInput(base), { legacySlug }),
          publishedAt: base.publishedAt,
          createdAt: base.publishedAt,
          updatedAt: base.updatedAt,
        },
      });
      const created = await tx.adminRecord.create({
        data: {
          entity: BLOG_ARTICLE_ENTITY,
          recordId: newId,
          data: toJson(data),
          status: merged.status,
          riskLevel: "low",
        },
      });
      await appendAdminAudit(tx, context, {
        actionType: "blog.article.adopt",
        targetEntity: BLOG_ARTICLE_ENTITY,
        targetId: newId,
        before: base,
        after: data,
      });
      return parseStoredArticle(created);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  return prisma.$transaction(async (tx) => {
    const record = await tx.adminRecord.findUnique({
      where: { entity_recordId: { entity: BLOG_ARTICLE_ENTITY, recordId: id } },
    });
    if (!record) throw new Error("مقاله پیدا نشد.");
    const current = parseStoredArticle(record);
    const previousStored = storedDataFromRecord(record);
    if (!current || !previousStored) throw new Error("داده مقاله قابل خواندن نیست.");
    const merged = blogArticleCreateSchema.parse({ ...articleToWriteInput(current), ...changes });
    await assertUniqueSlug(tx, merged.slug, id);
    const data = storedDataFromInput(id, merged, {
      previous: previousStored,
      actor: actorLabel(context),
    });
    const updated = await tx.adminRecord.update({
      where: { entity_recordId: { entity: BLOG_ARTICLE_ENTITY, recordId: id } },
      data: { data: toJson(data), status: merged.status },
    });
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.update",
      targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: id,
      before: current,
      after: data,
    });
    return parseStoredArticle(updated);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

/**
 * Archive a hard-coded legacy article atomically.
 * A managed tombstone shadows the old slug while its original content is stored
 * in the standard deletion archive, so the article can be restored later.
 */
export async function archiveLegacyBlogArticle(
  idValue: string,
  context: AdminAuditContext,
  reason: string,
): Promise<{ id: string; archived: true }> {
  const id = decodeURIComponent(idValue);
  if (!id.startsWith("legacy:")) throw new Error("مقاله پیدا نشد.");
  const slug = normalizeBlogSlug(id.slice("legacy:".length));
  const source = blogArticles.find((article) => article.slug === slug);
  if (!source) throw new Error("مقاله پیدا نشد.");
  const base = legacyArticle(source);
  const newId = `BLOG-${randomUUID()}`;

  return prisma.$transaction(async (tx) => {
    const rows = await tx.adminRecord.findMany({ where: { entity: BLOG_ARTICLE_ENTITY } });
    if (rows.map(parseStoredArticle).some((article) => article?.legacySlug === slug)) {
      throw new Error("این مقاله قبلاً وارد مدیریت محتوای پنل شده است. صفحه را تازه‌سازی کنید.");
    }
    await assertUniqueSlug(tx, slug, id);
    const data = storedDataFromInput(newId, articleToWriteInput(base), {
      legacySlug: slug,
      actor: actorLabel(context),
      previous: {
        ...storedDataFromInput(newId, articleToWriteInput(base), { legacySlug: slug }),
        publishedAt: base.publishedAt,
        createdAt: base.publishedAt,
        updatedAt: base.updatedAt,
      },
    });
    const snapshot = {
      kind: "blog",
      id: newId,
      title: base.title,
      status: "published",
      recordStatus: "published",
      recordData: data,
      source: "record",
      legacy: false,
      archivedAt: new Date().toISOString(),
      reason,
      by: context.actorAdminId,
    };
    await tx.adminRecord.create({
      data: { entity: BLOG_ARTICLE_ENTITY, recordId: newId, data: toJson(data), status: "removed", riskLevel: "low" },
    });
    await tx.adminRecord.create({
      data: {
        entity: "deletionArchive",
        recordId: `blog:${newId}`,
        status: "archived",
        data: JSON.parse(JSON.stringify(snapshot)) as Prisma.InputJsonValue,
      },
    });
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.archive_legacy",
      targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: newId,
      before: base,
      after: { status: "removed", reason, archive: `blog:${newId}` },
    });
    return { id: newId, archived: true as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function removeBlogArticle(
  idValue: string,
  context: AdminAuditContext,
) {
  const id = decodeURIComponent(idValue);
  if (id.startsWith("legacy:")) {
    return updateBlogArticle(id, { status: "removed" }, context);
  }
  return prisma.$transaction(async (tx) => {
    const record = await tx.adminRecord.findUnique({
      where: { entity_recordId: { entity: BLOG_ARTICLE_ENTITY, recordId: id } },
    });
    if (!record) throw new Error("مقاله پیدا نشد.");
    const current = parseStoredArticle(record);
    const raw = storedDataFromRecord(record);
    if (!current || !raw) throw new Error("داده مقاله قابل خواندن نیست.");
    const updatedData = { ...raw, updatedAt: new Date().toISOString(), updatedBy: actorLabel(context) };
    await tx.adminRecord.update({
      where: { entity_recordId: { entity: BLOG_ARTICLE_ENTITY, recordId: id } },
      data: { data: toJson(updatedData), status: "removed" },
    });
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.remove",
      targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: id,
      before: current,
      after: { ...current, status: "removed" },
    });
    return { id, removed: true };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
