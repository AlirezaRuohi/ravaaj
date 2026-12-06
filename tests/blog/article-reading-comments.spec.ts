import { expect, test } from "@playwright/test";

test("blog cards show publication date and reading time; article has a readable body and public comments", async ({ page, request }) => {
  test.setTimeout(60_000);
  await page.goto("/blog", { waitUntil: "domcontentloaded" });
  const card = page.locator("a").filter({ has: page.locator("[data-article-card-details]") }).first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card.locator("time[datetime]")).toBeVisible();
  await expect(card.locator("[data-article-card-details]")).toContainText("دقیقه مطالعه");
  const href = await card.getAttribute("href");
  expect(href).toBeTruthy();
  await card.click();
  const body = page.locator("[data-article-reading-body]");
  await expect(body).toBeVisible({ timeout: 15_000 });
  await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");
  expect(await body.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(17);
  await expect(page.getByRole("heading", { name: "دیدگاه کاربران" })).toBeVisible();
  const endpoint = "/api" + href + "/comments";
  const response = await request.get(endpoint);
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(Array.isArray(result.comments)).toBe(true);
  for (const comment of result.comments) {
    expect(comment).not.toHaveProperty("userId");
    expect(comment).not.toHaveProperty("moderationStatus");
  }
  const unauthorized = await request.post(endpoint, { data: { text: "دیدگاه آزمایشی مهمان" } });
  expect(unauthorized.status()).toBe(401);
});

test("article card date, duration and read action stay on one line at desktop and mobile widths", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/blog", { waitUntil: "domcontentloaded" });
  const footer = page.locator("[data-article-card-details]").first();
  await expect(footer).toBeVisible({ timeout: 15_000 });
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(footer.locator("[data-article-card-read]")).toBeVisible();
    await expect.poll(() => footer.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const children = Array.from(element.children).map((child) => child.getBoundingClientRect());
      const centers = children.map((rect) => rect.top + rect.height / 2);
      return {
        count: children.length,
        aligned: Math.max(...centers) - Math.min(...centers) <= 1,
        fits: children.every((rect) => rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1),
      };
    })).toEqual({ count: 3, aligned: true, fits: true });
  }
});

test("article content is centered and constrained to a comfortable width on desktop and mobile", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/blog", { waitUntil: "domcontentloaded" });
  const card = page.locator("a").filter({ has: page.locator("[data-article-card-details]") }).first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.click();
  const panel = page.locator("#site-header .ravaj-header-panel");
  const body = page.locator("[data-article-reading-body]");
  await expect(panel).toBeVisible();
  await expect(body).toBeVisible({ timeout: 15_000 });
  for (const width of [1600, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => {
      const [h, b] = await Promise.all([panel.boundingBox(), body.boundingBox()]);
      if (!h || !b) return Infinity;
      const centered = Math.abs(h.x + h.width / 2 - (b.x + b.width / 2));
      const maxWidth = width >= 1024 ? 1136 : width >= 640 ? width - 40 : width - 24;
      return Math.max(centered, Math.abs(b.width - Math.min(h.width, maxWidth)));
    }).toBeLessThanOrEqual(1);
  }
});
