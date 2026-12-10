import { randomUUID } from "node:crypto";
import { requestMemo } from "@/lib/cache/request-memo";
import { Prisma, type Article } from "@prisma/client";
import { z } from "zod";
import { blogCategories, type BlogArticle, type BlogArticleSection, type BlogCategoryKey } from "@/app/blog/articles";
import { getBlogArticleImagePath } from "@/app/blog/articleSeo";
import { appendAdminAudit, type AdminAuditContext } from "@/lib/admin/audit-service";
import { prisma } from "@/lib/db/prisma";
import { ARTICLE_STATUSES, articlePublicWhere, isArticlePublic, effectivePublishedAt, transitionArticleStatus, type ArticleAction, type ArticleStatus } from "@/lib/blog/article-workflow";
import { richDocumentSchema, sectionsToRichDocument, richDocumentToSections, validateRichDoc, type RichNode } from "@/lib/blog/rich-document";

export const BLOG_ARTICLE_ENTITY = "blogArticle";
export const BLOG_CATEGORY_KEYS = ["product", "marketing", "users", "growth", "operations"] as const;
export const BLOG_ADMIN_STATUSES = ["draft", "in_review", "approved", "scheduled", "published", "paused"] as const;
const BLOG_STORED_STATUSES = ARTICLE_STATUSES;

export type BlogManagedStatus = (typeof BLOG_STORED_STATUSES)[number];
export type BlogContentLink = { label: string; url: string };
export type BlogContentSection = BlogArticleSection & { links: BlogContentLink[] };

export type PublicBlogArticle = Omit<BlogArticle, "sections"> & {
  id: string;
  source: "legacy" | "managed";
  status: BlogManagedStatus;
  isPublic: boolean;
  legacySlug?: string;
  readTimeMinutes: number;
  sections: BlogContentSection[];
  richDocument: RichNode;
  coverImage: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  publishedAt: string;
  scheduledAt: string | null;
  reviewedAt: string | null;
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
  richDocument: richDocumentSchema.optional(),
  seoTitle: z.string().trim().max(180).optional().default(""),
  seoDescription: z.string().trim().max(320).optional().default(""),
  seoKeywords: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  status: z.enum(BLOG_STORED_STATUSES).optional().default("draft"),
}).strict();

export const blogArticleUpdateSchema = blogArticleCreateSchema.partial().strict();

// A cover-only update is safe across editorial states: it never changes the
// article body, slug, SEO fields, or publication workflow.
export const blogArticleCoverUpdateSchema = z.object({
  coverImage: urlSchema,
}).strict();
export type BlogArticleWriteInput = z.infer<typeof blogArticleCreateSchema>;
export type BlogArticleUpdateInput = z.infer<typeof blogArticleUpdateSchema>;

/**
 * Canonical article repository. Prior admin_records and hardcoded articles
 * are copied by the SQL migration, and are never consulted at runtime.
 * Only one database table can decide article visibility or deletion.
 */
type StoredArticleData = BlogArticleWriteInput & {
  id: string;
  legacySlug?: string;
  publishedAt: string | null;
  scheduledAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
};

type ArticleTx = Prisma.TransactionClient;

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

function documentFromContent(value: Prisma.JsonValue): RichNode | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data=value as Record<string,unknown>;
  if(data.format !== "tiptap-v1") return null;
  try {return validateRichDoc(data.document)} catch {return null;}
}

function sectionsFromContent(value: Prisma.JsonValue): BlogContentSection[] {
  if (!value || Array.isArray(value) || typeof value !== "object") return [];
  const doc = value as Record<string, unknown>;
  if (doc.format === "tiptap-v1") {
    const document=documentFromContent(value);
    return document ? richDocumentToSections(document).filter(s=>s.paragraphs.some(Boolean)) : [];
  }
  if (doc.format !== "sections-v1" || !Array.isArray(doc.sections)) return [];
  const parsed = z.array(sectionSchema).safeParse(doc.sections);
  if (!parsed.success) return [];
  return parsed.data.map((section) => ({
    heading: section.heading || undefined,
    paragraphs: section.paragraphs,
    links: section.links,
  }));
}

function sectionsDocument(sections: BlogContentSection[], richDocument?: RichNode): Prisma.InputJsonValue {
  return richDocument ? json({ format: "tiptap-v1", document: richDocument }) : json({ format: "sections-v1", sections });
}

function toPublicArticle(row: Article): PublicBlogArticle {
  const sections = sectionsFromContent(row.content);
  const richDocument = documentFromContent(row.content) ?? sectionsToRichDocument(sections);
  const category = categoryFor(row.categoryKey as BlogCategoryKey);
  return {
    id: row.id,
    source: "managed",
    status: row.status as BlogManagedStatus,
    isPublic: isArticlePublic(row),
    legacySlug: row.legacySlug ?? undefined,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    category: category.label,
    categoryKey: category.key,
    readTimeMinutes: row.readTimeMinutes,
    readTime: `${row.readTimeMinutes.toLocaleString("fa-IR")} دقیقه مطالعه`,
    publishedLabel: "مقاله رواج",
    sections,
    richDocument,
    coverImage: row.coverImage,
    seoTitle: row.seoTitle || row.title,
    seoDescription: row.seoDescription || row.excerpt,
    seoKeywords: row.seoKeywords.length ? row.seoKeywords : [category.label, "مجله رواج", "ساخت محصول", "رواج"],
    publishedAt: effectivePublishedAt(row).toISOString(),
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function editable(article: PublicBlogArticle): BlogArticleWriteInput {
  return {
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    categoryKey: article.categoryKey,
    readTimeMinutes: article.readTimeMinutes,
    coverImage: article.coverImage,
    richDocument: article.richDocument,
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

function actorLabel(context: AdminAuditContext) {
  return context.actorEmail ?? context.actorAdminId ?? "admin";
}

function snapshot(row: Article): StoredArticleData {
  const current = toPublicArticle(row);
  return {
    ...editable(current),
    status: row.status as BlogManagedStatus,
    id: row.id,
    legacySlug: row.legacySlug ?? undefined,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedByAdminId ?? undefined,
  };
}

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

async function availableSlug(tx: ArticleTx, slug: string, exceptId?: string) {
  if (slug.length < 2) throw new Error("اسلاگ مقاله معتبر نیست.");
  const [article, alias] = await Promise.all([
    tx.article.findUnique({ where: { slug }, select: { id: true } }),
    tx.articleSlugAlias.findUnique({ where: { slug }, select: { articleId: true } }),
  ]);
  if (article && article.id !== exceptId || alias && alias.articleId !== exceptId) {
    throw new Error("این اسلاگ قبلاً برای مقاله دیگری استفاده شده است.");
  }
}

async function resolveArticle(tx: ArticleTx | typeof prisma, id: string): Promise<Article | null> {
  if (!id.startsWith("legacy:")) return tx.article.findUnique({ where: { id } });
  const slug = normalizeBlogSlug(id.slice("legacy:".length));
  return tx.article.findFirst({ where: { OR: [{ id }, { slug }, { legacySlug: slug }] } });
}

async function syncCoverMedia(tx: ArticleTx, articleId: string, before: string, after: string, title: string) {
  if (before === after) return;
  if (before) await tx.articleMedia.deleteMany({ where: { articleId, role: "cover", url: before } });
  if (after) {
    await tx.articleMedia.create({
      data: { articleId, url: after, role: "cover", altText: title, sortOrder: 0 },
    });
  }
}

async function syncInlineMedia(tx:ArticleTx, articleId:string, doc?:RichNode) {
  const urls=new Map<string,{url:string;altText:string;sortOrder:number}>();
  function walk(node:RichNode){
    if(node.type==="image"){
      const url=String(node.attrs?.src??"");
      if(url && !urls.has(url))urls.set(url,{url,altText:String(node.attrs?.alt??"").slice(0,250),sortOrder:urls.size});
    }
    for(const child of node.content??[])walk(child);
  }
  if(doc)walk(doc);
  await tx.articleMedia.deleteMany({where:{articleId,role:"inline"}});
  if(urls.size)await tx.articleMedia.createMany({
    data:[...urls.values()].map(v=>({articleId,role:"inline",...v})),
  });
}

async function revision(tx: ArticleTx, row: Article, actorAdminId?: string) {
  await tx.articleRevision.create({
    data: {
      articleId: row.id, version: row.version,
      snapshot: json(snapshot(row)), actorAdminId,
    },
  });
}

function mutation(input: BlogArticleWriteInput, publishedAt: Date | null, context: AdminAuditContext) {
  const slug = normalizeBlogSlug(input.slug);
  if (slug.length < 2) throw new Error("اسلاگ مقاله معتبر نیست.");
  return {
    title: input.title, slug, excerpt: input.excerpt,
    categoryKey: input.categoryKey, readTimeMinutes: input.readTimeMinutes,
    coverImage: input.coverImage, content: sectionsDocument(input.sections, input.richDocument),
    seoTitle: input.seoTitle, seoDescription: input.seoDescription,
    seoKeywords: uniqueKeywords(input.seoKeywords), status: input.status,
    publishedAt, updatedByAdminId: context.actorAdminId,
  };
}

export function getBlogArticleCoverPath(article: Pick<PublicBlogArticle, "slug" | "coverImage">) {
  return article.coverImage.trim() || getBlogArticleImagePath(article.slug);
}

export async function listPublishedBlogArticles(): Promise<PublicBlogArticle[]> {
  const rows = await prisma.article.findMany({
    where: articlePublicWhere(),
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toPublicArticle);
}

export async function listPublishedBlogArticlesByCategoryKeys(
  categoryKeys: readonly BlogCategoryKey[],
  limit = 12,
): Promise<PublicBlogArticle[]> {
  const uniqueKeys = [...new Set(categoryKeys)];
  if (!uniqueKeys.length) return [];
  const take = Math.max(1, Math.min(50, Math.trunc(limit)));
  const rows = await prisma.article.findMany({
    where: { AND: [articlePublicWhere(), { categoryKey: { in: uniqueKeys } }] },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take,
  });
  return rows.map(toPublicArticle);
}

export const getPublicBlogArticleBySlug = requestMemo(async (slugValue: string): Promise<PublicBlogArticle | null> => {
  const slug = normalizeBlogSlug(slugValue);
  const row = await prisma.article.findUnique({ where: { slug } });
  return row && isArticlePublic(row) ? toPublicArticle(row) : null;
});

/** Read only public article slugs; never resurrect archived editorial material. */
export async function listPublicBlogSlugs(slugs: readonly string[]): Promise<string[]> {
  if (!slugs.length) return [];
  const rows = await prisma.article.findMany({
    where: { AND: [articlePublicWhere(), { slug: { in: [...new Set(slugs)] } }] },
    select: { slug: true },
  });
  return rows.map(row => row.slug);
}

/** Related cards need metadata only, not every full article document. */
export async function listRelatedPublicBlogCards(slug: string, categoryKey: BlogCategoryKey) {
  const select = { slug: true, title: true, readTimeMinutes: true, publishedAt: true, scheduledAt: true, createdAt: true } as const;
  const orderBy = [{ publishedAt: "desc" as const }, { createdAt: "desc" as const }];
  const same = await prisma.article.findMany({
    where: { AND: [articlePublicWhere(), { slug: { not: slug }, categoryKey }] },
    select, orderBy, take: 3,
  });
  const other = same.length === 3 ? [] : await prisma.article.findMany({
    where: { AND: [articlePublicWhere(), { slug: { not: slug }, categoryKey: { not: categoryKey } }] },
    select, orderBy, take: 3 - same.length,
  });
  return [...same, ...other].map(row => ({
    slug: row.slug, title: row.title, publishedAt: effectivePublishedAt(row).toISOString(),
    readTime: `${row.readTimeMinutes.toLocaleString("fa-IR")} دقیقه مطالعه`,
  }));
}

export async function getBlogArticleRedirectBySlug(slugValue: string): Promise<string | null> {
  const alias = await prisma.articleSlugAlias.findUnique({
    where: { slug: normalizeBlogSlug(slugValue) },
    include: { article: { select: { slug: true, status: true, scheduledAt: true } } },
  });
  return alias?.article && isArticlePublic(alias.article) ? alias.article.slug : null;
}

export async function listAdminBlogArticles(): Promise<Array<PublicBlogArticle & { views30: number }>> {
  const [rows, counts] = await Promise.all([
    prisma.article.findMany({where: { status: { not: "removed" } },orderBy: [{updatedAt: "desc"}]}),
    prisma.articleAnalyticsVisit.groupBy({
      by:["articleId"],
      where:{firstSeenAt:{gte:new Date(Date.now()-30*86_400_000)}},
      _count:{_all:true},
    }),
  ]);
  const views=new Map(counts.map(c=>[c.articleId,c._count._all]));
  return rows.map(row=>({...toPublicArticle(row),views30:views.get(row.id)??0}));
}

export async function getAdminBlogArticle(idValue: string): Promise<PublicBlogArticle | null> {
  const id = decodeURIComponent(idValue);
  const row = await resolveArticle(prisma, id);
  return row && row.status !== "removed" ? toPublicArticle(row) : null;
}

export async function createBlogArticle(rawInput: unknown, context: AdminAuditContext) {
  const input = blogArticleCreateSchema.parse(rawInput);
  if (input.status !== "draft") throw new Error("مقاله جدید ابتدا باید به‌صورت پیش‌نویس ساخته شود.");
  const id = `BLOG-${randomUUID()}`;
  return prisma.$transaction(async (tx) => {
    const slug = normalizeBlogSlug(input.slug);
    await availableSlug(tx, slug);
    const row = await tx.article.create({
      data: {
        id, ...mutation(input, input.status === "published" ? new Date() : null, context),
        createdByAdminId: context.actorAdminId,
      },
    });
    await revision(tx, row, context.actorAdminId);
    await syncCoverMedia(tx, id, "", row.coverImage, row.title);
    await syncInlineMedia(tx, id, input.richDocument);
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.create", targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: id, after: snapshot(row),
    });
    return toPublicArticle(row);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function updateBlogArticle(idValue: string, rawChanges: unknown, context: AdminAuditContext) {
  const changes = blogArticleUpdateSchema.parse(rawChanges);
  return prisma.$transaction(async (tx) => {
    const current = await resolveArticle(tx, decodeURIComponent(idValue));
    if (!current || current.status === "removed") throw new Error("مقاله پیدا نشد.");
    if (["in_review","approved","scheduled","published"].includes(current.status)) throw new Error("برای ویرایش مقاله در فرایند بررسی یا انتشار، ابتدا آن را به پیش‌نویس برگردانید یا انتشار را متوقف کنید.");
    const previous = snapshot(current);
    if (changes.status && changes.status !== current.status) throw new Error("تغییر وضعیت مقاله فقط از مسیر گردش‌کار انتشار مجاز است.");
    const merged = blogArticleCreateSchema.parse({ ...editable(toPublicArticle(current)), ...changes, status: current.status });
    const nextSlug = normalizeBlogSlug(merged.slug);
    await availableSlug(tx, nextSlug, current.id);
    const publishedAt = merged.status === "published" ? current.publishedAt ?? new Date() : current.publishedAt;
    if (nextSlug !== current.slug) {
      // A previously-used slug may become the canonical slug again.
      await tx.articleSlugAlias.deleteMany({ where: { slug: nextSlug, articleId: current.id } });
      await tx.articleSlugAlias.upsert({
        where: { slug: current.slug },
        create: { slug: current.slug, articleId: current.id },
        update: { articleId: current.id },
      });
    }
    const applied = await tx.article.updateMany({
      where: { id: current.id, version: current.version, status: { not: "removed" } },
      data: { ...mutation(merged, publishedAt, context), version: { increment: 1 } },
    });
    if (applied.count !== 1) throw new Error("مقاله هم‌زمان توسط مدیر دیگری تغییر کرده است؛ صفحه را تازه‌سازی کنید.");
    const row = await tx.article.findUniqueOrThrow({ where: { id: current.id } });
    await revision(tx, row, context.actorAdminId);
    await syncCoverMedia(tx, row.id, current.coverImage, row.coverImage, row.title);
    await syncInlineMedia(tx, row.id, merged.richDocument);
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.update", targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: current.id, before: previous, after: snapshot(row),
    });
    return toPublicArticle(row);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

/**
 * Save only the cover of an existing article, even when it is published.
 * General article editing remains locked by workflow status.
 */
export async function updateBlogArticleCover(idValue: string, rawChanges: unknown, context: AdminAuditContext) {
  const { coverImage } = blogArticleCoverUpdateSchema.parse(rawChanges);
  return prisma.$transaction(async (tx) => {
    const current = await resolveArticle(tx, decodeURIComponent(idValue));
    if (!current || current.status === "removed") throw new Error("مقاله پیدا نشد.");
    if (coverImage === current.coverImage) return toPublicArticle(current);

    const before = snapshot(current);
    const applied = await tx.article.updateMany({
      where: { id: current.id, version: current.version, status: current.status },
      data: {
        coverImage,
        updatedByAdminId: context.actorAdminId,
        version: { increment: 1 },
      },
    });
    if (applied.count !== 1) throw new Error("مقاله هم‌زمان توسط مدیر دیگری تغییر کرده است؛ صفحه را تازه‌سازی کنید.");

    const updated = await tx.article.findUniqueOrThrow({ where: { id: current.id } });
    await revision(tx, updated, context.actorAdminId);
    await syncCoverMedia(tx, updated.id, current.coverImage, updated.coverImage, updated.title);
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.cover.update",
      targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: updated.id,
      before,
      after: snapshot(updated),
    });
    return toPublicArticle(updated);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

/** Only for compatibility with the phase-0 archive API. */
export async function removeBlogArticle(idValue: string, context: AdminAuditContext) {
  const row = await updateBlogArticle(idValue, { status: "removed" }, context);
  return { id: row.id, removed: true };
}

export async function archiveLegacyBlogArticle(idValue: string, context: AdminAuditContext, reason: string) {
  return archiveBlogArticle(idValue, context, reason);
}

export async function archiveBlogArticle(
  idValue: string, context: AdminAuditContext, reason: string,
): Promise<{ id: string; archived: true }> {
  if (reason.trim().length < 5 || reason.trim().length > 1200) {
    throw new Error("دلیل حذف باید بین ۵ تا ۱۲۰۰ نویسه باشد.");
  }
  return prisma.$transaction(async (tx) => {
    const row = await resolveArticle(tx, decodeURIComponent(idValue));
    if (!row || row.status === "removed") throw new Error("مقاله پیدا نشد.");
    const previous = snapshot(row);
    const archiveId = `blog:${row.id}`;
    const archivedAt = new Date().toISOString();
    const payload = {
      kind: "blog", id: row.id, title: row.title,
      status: row.status, recordStatus: row.status,
      recordData: previous, source: "record", legacy: false,
      archivedAt, reason: reason.trim(), by: context.actorAdminId,
    };
    await tx.adminRecord.create({
      data: { entity: "deletionArchive", recordId: archiveId, data: json(payload), status: "archived" },
    });
    const applied = await tx.article.updateMany({
      where: { id: row.id, version: row.version, status: { not: "removed" } },
      data: { status: "removed", version: { increment: 1 }, updatedByAdminId: context.actorAdminId },
    });
    if (applied.count !== 1) throw new Error("ARCHIVE_CHANGED");
    const removed = await tx.article.findUniqueOrThrow({ where: { id: row.id } });
    await revision(tx, removed, context.actorAdminId);
    await appendAdminAudit(tx, context, {
      actionType: "blog.article.archive", targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: row.id, before: previous, after: snapshot(removed),
    });
    return { id: row.id, archived: true as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function manageArchivedBlogArticle(
  id: string, action: "restore" | "purge", context: AdminAuditContext, reason: string,
): Promise<{ id: string; action: "restore" | "purge" }> {
  if (action === "purge" && (reason.trim().length < 5 || reason.trim().length > 1200)) {
    throw new Error("دلیل حذف دائمی باید بین ۵ تا ۱۲۰۰ نویسه باشد.");
  }
  return prisma.$transaction(async (tx) => {
    const archive = await tx.adminRecord.findUnique({
      where: { entity_recordId: { entity: "deletionArchive", recordId: `blog:${id}` } },
    });
    if (!archive || archive.status !== "archived") throw new Error("مورد در بایگانی پیدا نشد.");
    const raw = archive.data;
    if (!raw || Array.isArray(raw) || typeof raw !== "object" || raw.kind !== "blog" || raw.id !== id) {
      throw new Error("اطلاعات بایگانی معتبر نیست.");
    }
    const row = await tx.article.findUnique({ where: { id } });
    if (!row || row.status !== "removed") throw new Error("ARCHIVE_CHANGED");
    const previous = snapshot(row);
    if (action === "restore") {
      const requested = String(raw.status ?? "draft");
      const restoreStatus = BLOG_STORED_STATUSES.includes(requested as BlogManagedStatus) && requested !== "removed"
        ? requested : "draft";
      const applied = await tx.article.updateMany({
        where: { id, version: row.version, status: "removed" },
        data: { status: restoreStatus, version: { increment: 1 }, updatedByAdminId: context.actorAdminId },
      });
      if (applied.count !== 1) throw new Error("ARCHIVE_CHANGED");
      const restored = await tx.article.findUniqueOrThrow({ where: { id } });
      await revision(tx, restored, context.actorAdminId);
      await appendAdminAudit(tx, context, {
        actionType: "blog.article.restore", targetEntity: BLOG_ARTICLE_ENTITY,
        targetId: id, before: previous, after: snapshot(restored),
      });
    } else {
      await tx.article.delete({ where: { id } });
      await appendAdminAudit(tx, context, {
        actionType: "blog.article.purge", targetEntity: BLOG_ARTICLE_ENTITY,
        targetId: id, before: previous, after: { id, purged: true, reason },
      });
    }
    await tx.adminRecord.delete({ where: { id: archive.id } });
    return { id, action };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

/** Role-checked API controls workflow transitions; the generic PATCH cannot publish. */
export async function transitionBlogArticle(
  idValue: string,
  action: ArticleAction,
  options: { scheduledAt?: string | null; reason?: string },
  context: AdminAuditContext,
) {
  return prisma.$transaction(async (tx) => {
    const current = await resolveArticle(tx, decodeURIComponent(idValue));
    if (!current || current.status === "removed") throw new Error("مقاله پیدا نشد.");
    const before = snapshot(current);
    const change = transitionArticleStatus(current.status as ArticleStatus, { action, ...options });
    const at = new Date();
    const applied = await tx.article.updateMany({
      where: { id: current.id, version: current.version, status: current.status },
      data: {
        status: change.status,
        scheduledAt: change.scheduledAt,
        publishedAt: change.status === "published" ? (current.publishedAt ?? at) : current.publishedAt,
        reviewedAt: action === "approve" ? at : current.reviewedAt,
        reviewedByAdminId: action === "approve" ? context.actorAdminId ?? null : current.reviewedByAdminId,
        updatedByAdminId: context.actorAdminId,
        version: { increment: 1 },
      },
    });
    if (applied.count !== 1) throw new Error("مقاله هم‌زمان توسط مدیر دیگری تغییر کرده است؛ صفحه را تازه‌سازی کنید.");
    const updated = await tx.article.findUniqueOrThrow({ where: { id: current.id } });
    await revision(tx, updated, context.actorAdminId);
    await appendAdminAudit(tx, context, {
      actionType: `blog.article.workflow.${action}`,
      targetEntity: BLOG_ARTICLE_ENTITY,
      targetId: current.id,
      before, after: snapshot(updated),
      reason: options.reason?.trim().slice(0, 1200),
    });
    return toPublicArticle(updated);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
