import { expect, test } from "@playwright/test";

const storageState = process.env.RAWAG_E2E_STORAGE_STATE;
const enabled = process.env.RAWAG_E2E_ISOLATED_DB === "1" && Boolean(storageState);
const qaBase = "http://127.0.0.1:3005";
const widths = [320, 375, 390, 768, 1024, 1440] as const;

test.describe("public identity — authenticated isolated QA", () => {
  test.use({ storageState: storageState || { cookies: [], origins: [] } });
  test.skip(!enabled, "Requires a signed-in QA storage state and an isolated test DB.");

  test.beforeEach(async ({ page }) => {
    if (test.info().project.use.baseURL !== qaBase) {
      throw new Error("These authenticated tests may run only against the local isolated QA server.");
    }
    await page.goto("/me/public-profile");
    await expect(page.getByRole("tab", { name: "هویت و معرفی" })).toBeVisible();
  });

  test("capture all three tabs across desktop, tablet and mobile without horizontal document overflow", async ({ page }, testInfo) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const [label, part] of [
        ["هویت و معرفی", "identity"],
        ["لینک‌ها و نمونه‌کار", "links"],
        ["انتشار و حریم خصوصی", "publication"],
      ] as const) {
        const tab = page.getByRole("tab", { name: label });
        await tab.click();
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(page).toHaveURL(new RegExp("profileTab=" + part));
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, "overflow at " + width + "px / " + part).toBeLessThanOrEqual(2);
        await page.screenshot({ path: testInfo.outputPath("profile-" + width + "-" + part + ".png"), fullPage: true });
      }
    }
  });

  test("keyboard tab navigation and field error are accessible", async ({ page }, testInfo) => {
    const tab = page.getByRole("tab", { name: "هویت و معرفی" });
    await tab.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "لینک‌ها و نمونه‌کار" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: "افزودن نمونه‌کار" }).click();
    await page.getByLabel("نشانی نمونه‌کار").last().fill("not a public URL");
    await page.getByRole("button", { name: "ذخیره تغییرات" }).click();
    await expect(page.getByLabel("نشانی نمونه‌کار").last()).toHaveAttribute("aria-invalid", "true");
    await page.screenshot({ path: testInfo.outputPath("portfolio-url-error.png"), fullPage: true });
  });

  test("headline persists through a real authenticated API roundtrip and is visible publicly", async ({ page }, testInfo) => {
    const initial = await page.request.get("/api/me/public-profile");
    expect(initial.ok()).toBe(true);
    const original = await initial.json() as { profile: Record<string, unknown>; username?: string | null };
    test.skip(!original.username, "Requires a QA account with a valid username.");
    const headline = "آزمون مرورگر: عنوان کوتاه فارسی";
    try {
      await page.locator("#public-headline").fill(headline);
      await page.getByRole("tab", { name: "انتشار و حریم خصوصی" }).click();
      await page.getByRole("button", { name: /^عمومی/ }).click();
      await page.getByRole("button", { name: "ذخیره تغییرات" }).click();
      await expect(page.getByText("تغییرات ذخیره شد", { exact: true })).toBeVisible();
      const persisted = await page.request.get("/api/me/public-profile");
      expect(persisted.ok()).toBe(true);
      expect((await persisted.json()).profile.headline).toBe(headline);
      await page.goto("/people/" + encodeURIComponent(original.username!));
      await expect(page.getByText(headline)).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("public-headline-saved.png"), fullPage: true });
    } finally {
      const restored = await page.request.patch("/api/me/public-profile", { data: original.profile });
      expect(restored.ok()).toBe(true);
    }
  });
});
