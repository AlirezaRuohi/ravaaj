import { randomUUID, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";

const enabled = process.env.CI === "true" &&
  process.env.RUN_DB_INTEGRATION_TESTS === "1" &&
  process.env.NEXT_PUBLIC_SITE_URL === "http://127.0.0.1:3005";
const slug = `editorial-acceptance-${randomUUID().slice(0, 12)}`;
const editorEmail = `cms-acceptance-${randomUUID().slice(0, 12)}@example.test`;
const viewerEmail = `cms-limited-${randomUUID().slice(0, 12)}@example.test`;
const password = `CiCms-${randomBytes(18).toString("base64url")}A1!`;
const db = new PrismaClient();
let editorId = "";
let viewerId = "";
let articleId = "";

test.describe("isolated authenticated editorial CMS acceptance", () => {
  test.skip(!enabled, "Only runs on GitHub CI's disposable PostgreSQL and Redis fixtures.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    const passwordHash = await bcrypt.hash(password, 8);
    const [editor, viewer] = await Promise.all([
      db.adminUser.create({ data: {
        email: editorEmail, name: "CMS CI Editor", passwordHash,
        role: "super_admin", permissions: ["*"], status: "active", mfaEnabled: false,
        mustChangePassword: false,
      } }),
      db.adminUser.create({ data: {
        email: viewerEmail, name: "CMS CI Restricted", passwordHash,
        role: "تحلیل‌گر", permissions: ["reports.view"], status: "active", mfaEnabled: false,
        mustChangePassword: false,
      } }),
    ]);
    editorId = editor.id;
    viewerId = viewer.id;
  });

  test.afterAll(async () => {
    try {
      if (articleId) await db.adminRecord.deleteMany({
        where: { entity: "deletionArchive", recordId: `blog:${articleId}` },
      });
      await db.article.deleteMany({ where: { slug } });
      await db.adminUser.deleteMany({ where: { id: { in: [editorId, viewerId].filter(Boolean) } } });
    } finally {
      await db.$disconnect();
    }
  });

  async function signIn(page: import("@playwright/test").Page, email: string) {
    const response = await page.request.post("/control-room/access/session", {
      data: { email, password },
    });
    expect(response.status(), await response.text()).toBe(200);
    expect((await response.json()).ok).toBe(true);
  }

  test("real editor session can create, edit, review, publish and archive an article", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, editorEmail);
    await page.goto("/admin/articles");
    await expect(page.getByText("مقالات مجله").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /مقاله جدید/ })).toBeVisible();

    const input = {
      title: "مقاله آزمایشی چرخه مدیریت رواج",
      slug,
      excerpt: "این مقاله تنها برای آزمون خودکار مدیریت محتوا، انتشار، سئو و بایگانی در دیتابیس موقت CI ساخته شده است.",
      categoryKey: "product",
      readTimeMinutes: 3,
      sections: [{ heading: "راهنما", paragraphs: ["متن فارسی برای آزمایش ساخت و انتشار مقاله در رواج."], links: [] }],
      seoTitle: "آزمون انتشار مقاله رواج",
      seoDescription: "توضیحات آزمایشی برای بازبینی عملکرد سئوی مقاله در نسخهٔ موقت CI.",
      seoKeywords: ["رواج", "آزمون"],
      status: "draft",
    };
    const create = await page.request.post("/api/admin/blog", { data: input });
    expect(create.status(), await create.text()).toBe(201);
    const created = (await create.json()).data as { id: string; status: string; slug: string };
    articleId = created.id;
    expect(created.status).toBe("draft");

    const hidden = await page.request.get(`/blog/${slug}`);
    expect(hidden.status()).toBe(404);

    const patch = await page.request.patch(`/api/admin/blog/${encodeURIComponent(articleId)}`, {
      data: { title: "مقاله آزمایشی ویرایش‌شده در پنل رواج" },
    });
    expect(patch.status(), await patch.text()).toBe(200);

    const editorPage = await page.goto(`/admin/articles/${encodeURIComponent(articleId)}`);
    expect(editorPage?.status()).toBe(200);
    await expect(page.getByText("ویرایش مقاله").first()).toBeVisible();
    await expect(page.locator('input[value="مقاله آزمایشی ویرایش‌شده در پنل رواج"]').first()).toBeVisible();

    for (const [action, status] of [
      ["submit_review", "in_review"],
      ["approve", "approved"],
      ["publish", "published"],
    ] as const) {
      const response = await page.request.post(
        `/api/admin/blog/${encodeURIComponent(articleId)}/workflow`,
        { data: { action } },
      );
      expect(response.status(), await response.text()).toBe(200);
      expect((await response.json()).data.status).toBe(status);
    }

    const publicArticle = await page.request.get(`/blog/${slug}`);
    expect(publicArticle.status()).toBe(200);
    const rss = await page.request.get("/blog/feed.xml");
    expect(rss.status()).toBe(200);
    expect(await rss.text()).toContain(slug);

    await page.goto("/admin/articles/seo");
    await expect(page.getByText(/ارزیابی سئوی مقالات|بررسی سئوی مقالات/).first()).toBeVisible();
    const analytics = await page.request.get(
      `/api/admin/blog/analytics?articleId=${encodeURIComponent(articleId)}`,
    );
    expect(analytics.status(), await analytics.text()).toBe(200);

    const archive = await page.request.delete(`/api/admin/blog/${encodeURIComponent(articleId)}`);
    expect(archive.status(), await archive.text()).toBe(200);
    const noLongerPublic = await page.request.get(`/blog/${slug}`);
    expect(noLongerPublic.status()).toBe(404);
    const afterArchiveFeed = await page.request.get("/blog/feed.xml");
    expect(await afterArchiveFeed.text()).not.toContain(slug);
    expect(await db.articleRevision.count({ where: { articleId } })).toBeGreaterThanOrEqual(5);
  });

  test("real restricted admin session cannot read or mutate editorial content", async ({ page }) => {
    await signIn(page, viewerEmail);
    const list = await page.request.get("/api/admin/blog");
    expect(list.status()).toBe(403);
    const create = await page.request.post("/api/admin/blog", { data: { title: "Forbidden" } });
    expect(create.status()).toBe(403);
    if (articleId) {
      const publish = await page.request.post(
        `/api/admin/blog/${encodeURIComponent(articleId)}/workflow`,
        { data: { action: "publish" } },
      );
      expect(publish.status()).toBe(403);
    }
    const seo = await page.request.get("/admin/articles/seo", { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(seo.status());
    expect(seo.headers().location).toContain("/403");
  });
});
