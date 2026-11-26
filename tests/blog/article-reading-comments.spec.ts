import { expect, test } from "@playwright/test";

test("blog cards show publication date and reading time; article has a readable body and public comments", async ({ page, request }) => {
  await page.goto("/blog");
  const card = page.locator("a").filter({ has: page.locator("[data-article-card-details]") }).first();
  await expect(card).toBeVisible();
  await expect(card.locator("time[datetime]")).toBeVisible();
  await expect(card.locator("[data-article-card-details]")).toContainText("دقیقه مطالعه");
  const href = await card.getAttribute("href");
  expect(href).toBeTruthy();
  await card.click();
  const body = page.locator("[data-article-reading-body]");
  await expect(body).toBeVisible();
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
