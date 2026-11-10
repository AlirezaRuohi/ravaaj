import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = Math.random().toString(36).slice(2, 12);
const slug = `phase1-test-${suffix}`;
const renamed = `phase1-edited-${suffix}`;
const adminId = `phase1-admin-${suffix}`;
let db: typeof import("@/lib/db/prisma").prisma;

const actor = { actorAdminId: adminId, actorEmail: `phase1-${suffix}@example.test` };

before(async () => {
  if (!enabled) return;
  ({ prisma: db } = await import("@/lib/db/prisma"));
  await db.adminUser.create({
    data: {
      id: adminId, email: actor.actorEmail, name: "Blog phase 1 integration",
      passwordHash: "integration-only-not-a-real-credential", role: "super_admin",
    },
  });
});

after(async () => {
  if (!enabled || !db) return;
  await db.adminRecord.deleteMany({ where: { entity: "deletionArchive", recordId: { contains: suffix } } });
  await db.article.deleteMany({ where: { OR: [{ slug }, { slug: renamed }] } });
  await db.adminUser.deleteMany({ where: { id: adminId } });
  await db.$disconnect();
});

test("migration seeds the original ten articles with their canonical URLs and initial revisions", { skip: !enabled }, async () => {
  const slugs = [
    "introduce-your-product-clearly",
    "validate-problem-before-mvp",
    "get-useful-user-feedback",
    "ship-consistently-with-a-small-team",
  ];
  for (const item of slugs) {
    const article = await db.article.findUniqueOrThrow({ where: { slug: item }, include: { revisions: true } });
    assert.equal(article.status, "published");
    assert.equal(article.version, 1);
    assert.equal(article.revisions.length, 1);
    assert.equal((article.content as Record<string, unknown>).format, "sections-v1");
    assert.ok(article.publishedAt);
  }
  assert.ok(await db.article.count() >= 10);
});

test("article CRUD, unique slugs, revisions, redirects, archive, restore and purge work with the normalized model", { skip: !enabled }, async () => {
  const {
    createBlogArticle, updateBlogArticle, transitionBlogArticle, getPublicBlogArticleBySlug,
    getBlogArticleRedirectBySlug,
  } = await import("@/lib/blog/article-store");
  const { stageExtendedDeletion, manageExtendedDeletion } = await import("@/lib/admin/deletion-archive-extended");
  const created = await createBlogArticle({
    title: "مقاله آزمایشی فاز یک",
    slug,
    excerpt: "این متن یک خلاصه معتبر برای بررسی ذخیره‌سازی و کنترل انتشار مقاله در دیتابیس است.",
    categoryKey: "product",
    readTimeMinutes: 3,
    coverImage: "/images/blog/phase1-cover.webp",
    sections: [{ heading: "مقدمه", paragraphs: ["این محتوای ساختاریافته برای تست کامل چرخه حیات ذخیره می‌شود."], links: [] }],
    seoTitle: "عنوان سئو تست", seoDescription: "توضیحات تست", seoKeywords: ["رواج", "مقاله"],
    status: "draft",
    richDocument:{type:"doc",content:[
      {type:"paragraph",content:[{type:"text",text:"محتوای کامل فارسی برای بررسی ذخیره مقاله در CMS رواج."}]},
      {type:"image",attrs:{src:"/media/article-phase3-test.png",alt:"تصویر آزمایشی"}}
    ]},
  }, actor);
  assert.ok(created);
  assert.equal(await getPublicBlogArticleBySlug(slug), null);
  const duplicate = {
    title: "مقاله آزمایشی دوم", slug,
    excerpt: "خلاصه دوم برای بررسی جلوگیری از ایجاد اسلاگ تکراری در مدیریت مقالات.",
    categoryKey: "product", readTimeMinutes: 3,
    sections: [{ paragraphs: ["بخش دوم برای آزمایش."], links: [] }], status: "draft",
  };
  await assert.rejects(createBlogArticle(duplicate, actor), /اسلاگ/);
  assert.equal(await db.articleMedia.count({ where: { articleId: created!.id, role: "cover" } }), 1);
  assert.equal(await db.articleMedia.count({where:{articleId:created!.id,role:"inline"}}),1);

  const edited = await updateBlogArticle(created!.id, { slug: renamed }, actor);
  await transitionBlogArticle(created!.id, "submit_review", {}, actor);
  await transitionBlogArticle(created!.id, "approve", {}, actor);
  await transitionBlogArticle(created!.id, "schedule", {scheduledAt:new Date(Date.now()+3600_000).toISOString()}, actor);
  assert.equal(await getPublicBlogArticleBySlug(renamed), null);
  await db.article.update({where:{id:created!.id},data:{scheduledAt:new Date(Date.now()-60_000)}});
  assert.ok(await getPublicBlogArticleBySlug(renamed));
  await transitionBlogArticle(created!.id, "publish", {}, actor);
  assert.equal(edited.slug, renamed);
  assert.equal(await getBlogArticleRedirectBySlug(slug), renamed);
  assert.equal((await getPublicBlogArticleBySlug(renamed))?.title, "مقاله آزمایشی فاز یک");
  assert.equal(await getPublicBlogArticleBySlug(slug), null);
  assert.equal(await db.articleRevision.count({ where: { articleId: created!.id } }), 6);

  const archived = await stageExtendedDeletion("blog", created!.id, actor, "حذف آزمایشی مقاله");
  assert.equal(archived.ok, true);
  assert.equal(await getPublicBlogArticleBySlug(renamed), null);
  assert.equal(await getBlogArticleRedirectBySlug(slug), null);
  assert.equal((await db.article.findUniqueOrThrow({ where: { id: created!.id } })).status, "removed");
  assert.equal(await db.articleRevision.count({ where: { articleId: created!.id } }), 7);

  const restored = await manageExtendedDeletion("blog", created!.id, "restore", actor, "");
  assert.equal(restored.ok, true);
  assert.ok(await getPublicBlogArticleBySlug(renamed));

  const reArchived = await stageExtendedDeletion("blog", created!.id, actor, "بایگانی مجدد آزمایشی");
  assert.equal(reArchived.ok, true);
  const purged = await manageExtendedDeletion("blog", created!.id, "purge", actor, "پاکسازی مقاله آزمایشی");
  assert.equal(purged.ok, true);
  assert.equal(await db.article.findUnique({ where: { id: created!.id } }), null);
  assert.equal(await db.articleSlugAlias.count({ where: { articleId: created!.id } }), 0);
});
