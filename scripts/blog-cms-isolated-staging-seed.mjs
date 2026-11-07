import { PrismaClient } from "@prisma/client";

// Disposable, explicitly approved Vercel Preview fixture only. Never run on live data.
// This intentionally does not repair or modify an existing article, user or product.
const allowedFlag = "approved-ravaaj-isolated-seed-20261107";
const expectedBranch = "feat/blog-cms-phase6-release-gates";
if (process.env.VERCEL_ENV !== "preview"
  || process.env.VERCEL_GIT_COMMIT_REF !== expectedBranch
  || process.env.BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP !== allowedFlag
  || !process.env.DATABASE_URL || !process.env.DIRECT_URL) {
  throw new Error("NO-GO: isolated staging seed requires the exact protected Preview branch and opt-in.");
}
const db = new PrismaClient();
const required = new Set([
  "20261106160000_editorial_articles_phase1",
  "20261106223000_article_workflow_phase3",
  "20261107003000_article_analytics_phase4",
]);
const stamp = new Date("2026-11-07T12:00:00.000Z");
const entries = [
  { id: "staging:published-acceptance-20261107", slug: "staging-published-acceptance-20261107",
    title: "مقاله آزمایشی انتشار در محیط تست رواج", status: "published",
    excerpt: "این مقاله صرفاً برای تست انتشار عمومی سیستم بلاگ در محیط آزمایشی ایزوله رواج ایجاد شده است." },
  { id: "staging:draft-acceptance-20261107", slug: "staging-draft-acceptance-20261107",
    title: "پیش‌نویس آزمایشی غیرعمومی رواج", status: "draft",
    excerpt: "این پیش‌نویس صرفاً برای اطمینان از عدم نمایش مطالب منتشرنشده در محیط آزمایشی رواج ایجاد شده است." },
];
async function main() {
  const [migrations, counts] = await Promise.all([
    db.$queryRaw`SELECT migration_name AS name, finished_at AS finished, rolled_back_at AS rolled
      FROM "_prisma_migrations"
      WHERE migration_name IN (
        '20261106160000_editorial_articles_phase1',
        '20261106223000_article_workflow_phase3',
        '20261107003000_article_analytics_phase4')`,
    db.$queryRaw`SELECT
      (SELECT COUNT(*) FROM "users") AS users,
      (SELECT COUNT(*) FROM "admin_users") AS admins,
      (SELECT COUNT(*) FROM "workspaces") AS workspaces,
      (SELECT COUNT(*) FROM "products") AS products,
      (SELECT COUNT(*) FROM "admin_records") AS admin_records,
      (SELECT COUNT(*) FROM "payments") AS payments,
      (SELECT COUNT(*) FROM "articles") AS articles,
      (SELECT COUNT(*) FROM "article_revisions") AS revisions`,
  ]);
  if (migrations.length !== required.size
    || migrations.some(m => !required.has(m.name) || !m.finished || m.rolled)) {
    throw new Error("NO-GO: isolated seed requires all editorial migrations applied successfully.");
  }
  if (counts.length !== 1
    || ["users", "admins", "workspaces", "products", "admin_records", "payments"]
      .some(key => BigInt(counts[0][key]) !== 0n)) {
    throw new Error("NO-GO: isolated seed refuses any real application data.");
  }
  const articles = BigInt(counts[0].articles);
  const revisions = BigInt(counts[0].revisions);
  if (articles > 0n && revisions > 0n) {
    const published = await db.article.count({ where: { status: "published" } });
    if (!published) throw new Error("NO-GO: staging data exists but there are no published articles.");
    console.log(`Isolated staging migration already seeded ${articles} articles with ${revisions} revisions; no fixture write needed.`);
    return;
  }
  if (articles !== 0n || revisions !== 0n) {
    throw new Error("NO-GO: partial staging article data must be investigated manually.");
  }
  await db.$transaction(async tx => {
    for (const entry of entries) {
      const content = { format: "sections-v1", sections: [
        { heading: "آزمون ایزوله بلاگ", paragraphs: [
          "این متن برای اطمینان از عملکرد صفحه مقاله، فهرست، RSS و محافظت از پیش‌نویس استفاده می‌شود.",
          "داده‌های این محیط نباید به دیتابیس اصلی سایت منتقل شوند."
        ], links: [] }
      ] };
      const publishedAt = entry.status === "published" ? stamp : null;
      const article = await tx.article.create({ data: {
        id: entry.id, slug: entry.slug, title: entry.title,
        excerpt: entry.excerpt, categoryKey: "product",
        readTimeMinutes: 2, coverImage: "", content,
        seoTitle: entry.title, seoDescription: entry.excerpt,
        seoKeywords: ["رواج", "آزمون انتشار"], status: entry.status,
        publishedAt, version: 1, createdAt: stamp, updatedAt: stamp,
      } });
      await tx.articleRevision.create({ data: {
        id: `staging-revision:${entry.slug}`, articleId: article.id,
        version: 1, createdAt: stamp,
        snapshot: {
          id: article.id, slug: article.slug, title: article.title,
          excerpt: article.excerpt, categoryKey: article.categoryKey,
          readTimeMinutes: article.readTimeMinutes, coverImage: "",
          sections: content.sections, seoTitle: article.seoTitle,
          seoDescription: article.seoDescription, seoKeywords: article.seoKeywords,
          status: article.status, publishedAt: publishedAt?.toISOString() ?? null,
          createdAt: stamp.toISOString(), updatedAt: stamp.toISOString(),
        },
      } });
    }
  });
  console.log("Isolated staging fixture seeded: 1 published, 1 draft, 2 immutable revisions.");
  console.log("Remove the one-time BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP opt-in after successful Preview deployment.");
}
main().catch(error => {
  console.error(error instanceof Error ? error.message : "NO-GO: isolated staging seed failed");
  process.exitCode = 1;
}).finally(async () => db.$disconnect());
