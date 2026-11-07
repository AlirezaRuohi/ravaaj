import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = randomUUID().slice(0, 12);
const slugs = {
  public: `phase6-visible-${suffix}`,
  draft: `phase6-draft-${suffix}`,
  scheduled: `phase6-scheduled-${suffix}`,
  paused: `phase6-paused-${suffix}`,
};
let db: typeof import("@/lib/db/prisma").prisma;

before(async () => {
  if (!enabled) return;
  ({ prisma: db } = await import("@/lib/db/prisma"));
  const now = new Date();
  for (const [status, slug] of Object.entries(slugs)) {
    await db.article.create({
      data: {
        id: `BLOG-phase6-${randomUUID()}`, slug, title: `مقاله تست ${status}`,
        excerpt: "این محتوای آزمایشی برای کنترل عمومی نبودن پیش‌نویس‌ها و پایداری زمان‌بندی تهیه شده است.",
        categoryKey: "product", content: { format: "sections-v1", sections: [
          { heading: "محتوا", paragraphs: ["متن معتبر مقاله آزمایشی"], links: [] },
        ] },
        status: status === "public" ? "published" : status,
        publishedAt: status === "public" ? now : null,
        scheduledAt: status === "scheduled" ? new Date(now.getTime() + 3_600_000) : null,
      },
    });
  }
});
after(async () => {
  if (!enabled || !db) return;
  await db.article.deleteMany({ where: { slug: { in: Object.values(slugs) } } });
  await db.$disconnect();
});
test("public visibility, scheduled release, pause and removal never leak to feed or reader", { skip: !enabled }, async () => {
  const { getPublicBlogArticleBySlug } = await import("@/lib/blog/article-store");
  const { GET } = await import("@/app/blog/feed.xml/route");
  async function feed() {
    const response = await GET();
    assert.equal(response.status, 200);
    return response.text();
  }
  assert.ok(await getPublicBlogArticleBySlug(slugs.public));
  for (const slug of [slugs.draft, slugs.scheduled, slugs.paused]) {
    assert.equal(await getPublicBlogArticleBySlug(slug), null);
  }
  const initial = await feed();
  assert.ok(initial.includes(slugs.public));
  assert.ok(!initial.includes(slugs.draft) && !initial.includes(slugs.scheduled) && !initial.includes(slugs.paused));
  await db.article.update({ where: { slug: slugs.scheduled }, data: { scheduledAt: new Date(Date.now() - 1_000) } });
  assert.ok(await getPublicBlogArticleBySlug(slugs.scheduled));
  assert.ok((await feed()).includes(slugs.scheduled));
  await db.article.update({ where: { slug: slugs.scheduled }, data: { status: "paused", scheduledAt: null } });
  assert.equal(await getPublicBlogArticleBySlug(slugs.scheduled), null);
  assert.ok(!(await feed()).includes(slugs.scheduled));
  await db.article.update({ where: { slug: slugs.public }, data: { status: "removed" } });
  assert.equal(await getPublicBlogArticleBySlug(slugs.public), null);
  assert.ok(!(await feed()).includes(slugs.public));
});
