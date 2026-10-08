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


const usernameMissingState = process.env.RAWAG_E2E_USERNAMELESS_STORAGE_STATE;
test.describe("public identity — genuine username gate QA", () => {
  test.use({ storageState: usernameMissingState || { cookies: [], origins: [] } });
  test.skip(
    process.env.RAWAG_E2E_ISOLATED_DB !== "1" || !usernameMissingState,
    "Requires a second, separately authenticated QA user with no username.",
  );

  test("username is missing: show first viewport gate, inert editor and private-only save", async ({ page }, testInfo) => {
    if (test.info().project.use.baseURL !== qaBase) throw new Error("Local isolated QA only.");
    await page.setViewportSize({ width: 390, height: 844 });
    const originalResponse = await page.request.get("/api/me/public-profile");
    expect(originalResponse.ok()).toBe(true);
    const original = await originalResponse.json() as { username: string | null; profile: Record<string, unknown> };
    expect(original.username).toBeFalsy();
    try {
      await page.goto("/me/public-profile?workspace=qa-workspace");
      await expect(page.getByText("برای شروع انتشار، نام کاربری لازم است")).toBeVisible();
      await expect(page.locator("[inert]")).toHaveCount(1);
      await expect(page.getByRole("link", { name: "ثبت نام کاربری" }).first()).toHaveAttribute("href", /workspace=qa-workspace/);
      await page.screenshot({ path: testInfo.outputPath("public-profile-username-gate-390.png"), fullPage: true });
      await page.getByRole("button", { name: "ادامه به‌صورت پیش‌نویس خصوصی" }).click();
      await expect(page.locator("[inert]")).toHaveCount(0);
      await page.locator("#public-headline").fill("عنوان خصوصی آزمایشی");
      await page.getByRole("button", { name: "ذخیره تغییرات" }).click();
      await expect(page.getByText("تغییرات ذخیره شد", { exact: true })).toBeVisible();
      const persisted = await page.request.get("/api/me/public-profile");
      expect((await persisted.json()).profile.visibility).toBe("private");
      await page.screenshot({ path: testInfo.outputPath("public-profile-private-draft-390.png"), fullPage: true });
    } finally {
      const restored = await page.request.patch("/api/me/public-profile", { data: original.profile });
      expect(restored.ok()).toBe(true);
    }
  });
});

test.describe("public identity — multi-link persistence QA", () => {
  test.use({ storageState: storageState || { cookies: [], origins: [] } });
  test.skip(!enabled, "Requires a signed-in isolated QA account.");

  test("two portfolio links and a single selected social link persist after refresh", async ({ page }, testInfo) => {
    if (test.info().project.use.baseURL !== qaBase) throw new Error("Local isolated QA only.");
    const before = await page.request.get("/api/me/public-profile");
    expect(before.ok()).toBe(true);
    const original = await before.json() as { username?: string | null; profile: Record<string, unknown> };
    test.skip(!original.username, "Requires QA username.");
    try {
      const cleared = await page.request.patch("/api/me/public-profile", {
        data: { ...original.profile, portfolioLinks: [], portfolioUrl: "", socialLinks: [] },
      });
      expect(cleared.ok()).toBe(true);
      await page.goto("/me/public-profile?profileTab=links");
      await page.getByRole("button", { name: "افزودن نمونه‌کار" }).click();
      await page.getByRole("button", { name: "افزودن نمونه‌کار" }).click();
      const titles = page.getByLabel("عنوان (اختیاری)");
      const urls = page.getByLabel("نشانی نمونه‌کار");
      await titles.nth(0).fill("نمونه اول");
      await urls.nth(0).fill("https://example.org/one");
      await titles.nth(1).fill("نمونه دوم");
      await urls.nth(1).fill("https://example.org/two");
      await page.getByRole("button", { name: "افزودن لینک" }).click();
      await page.getByRole("button", { name: "اینستاگرام", exact: true }).click();
      await page.locator("#social-instagram").fill("https://instagram.com/rawag_qa");
      await page.getByRole("button", { name: "ذخیره تغییرات" }).click();
      await expect(page.getByText("تغییرات ذخیره شد", { exact: true })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("tab", { name: "لینک‌ها و نمونه‌کار" })).toHaveAttribute("aria-selected", "true");
      await expect(page.getByLabel("نشانی نمونه‌کار")).toHaveCount(2);
      await expect(page.locator("#social-instagram")).toHaveValue("https://instagram.com/rawag_qa");
      const after = await page.request.get("/api/me/public-profile");
      const saved = (await after.json()).profile as { portfolioLinks: unknown[]; socialLinks: unknown[] };
      expect(saved.portfolioLinks).toHaveLength(2);
      expect(saved.socialLinks).toHaveLength(1);
      await page.screenshot({ path: testInfo.outputPath("public-profile-two-portfolios-and-instagram.png"), fullPage: true });
    } finally {
      const restored = await page.request.patch("/api/me/public-profile", { data: original.profile });
      expect(restored.ok()).toBe(true);
    }
  });
});
