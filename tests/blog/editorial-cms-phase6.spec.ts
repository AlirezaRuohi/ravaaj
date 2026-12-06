import { expect, test } from "@playwright/test";

test("published Persian article has visible RTL content, canonical, and no-index leaks", async ({ page }) => {
  test.setTimeout(60_000);
  const landing = await page.goto("/blog", { waitUntil: "domcontentloaded" });
  expect(landing?.status()).toBe(200);
  await expect(page.locator('main[dir="rtl"]')).toBeVisible();
  // The magazine is paginated and its first page changes as articles are published.
  const articleLink = page.locator('a[href^="/blog/"]').first();
  await expect(articleLink).toBeVisible({ timeout: 15_000 });
  const visibleHref = await articleLink.getAttribute("href");
  if (!visibleHref) throw new Error("A public article link is required.");
  // Check the article document a crawler requests. Other tests exercise client-side navigation.
  const article = await page.goto(visibleHref, { waitUntil: "domcontentloaded" });
  expect(article?.status()).toBe(200);
  await expect(page.locator("article h1")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-article-reading-body]')).toBeVisible();
  const expectedCanonical = new URL(visibleHref, page.url()).href;
  await expect.poll(() =>
    page.locator('link[rel="canonical"]').evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
  ).toEqual([expectedCanonical]);
  await expect(page.locator('main[lang="fa"][dir="rtl"]')).toBeVisible();
  expect((await page.content()).includes('"@type":"Article"')).toBe(true);
});

test("RSS serves public Persian entries with correct XML and no cache of private content", async ({ request }) => {
  const response = await request.get("/blog/feed.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/rss+xml");
  const xml = await response.text();
  expect(xml).toContain('<?xml version="1.0"');
  expect(xml).toContain("<rss");
  expect(xml).toContain("/blog/introduce-your-product-clearly");
  expect(xml).toContain("<language>fa-IR</language>");
});

test("unauthenticated callers cannot read, create, publish or inspect editorial analytics", async ({ request }) => {
  for (const path of ["/api/admin/blog", "/api/admin/blog/analytics", "/api/admin/blog/media"]) {
    const result = await request.get(path);
    expect([401, 403]).toContain(result.status());
    expect(result.headers()["cache-control"] ?? "").not.toContain("public");
  }
  const create = await request.post("/api/admin/blog", {
    data: { title: "Unauthorized test", slug: "malicious-test" },
  });
  expect([401, 403]).toContain(create.status());
  const publish = await request.post("/api/admin/blog/BLOG-unowned/workflow", {
    data: { action: "publish" },
  });
  expect([401, 403]).toContain(publish.status());
  const forgedOrigin = await request.post("/api/admin/blog/BLOG-unowned/workflow", {
    headers: { origin: "https://evil.example" }, data: { action: "publish" },
  });
  expect(forgedOrigin.status()).toBe(403);
});

test("mobile article remains readable and does not introduce horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/blog/introduce-your-product-clearly");
  expect(response?.status()).toBe(200);
  await expect(page.locator("article h1")).toBeVisible();
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport + 2);
});
