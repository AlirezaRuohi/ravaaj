import { expect, test } from "@playwright/test";

const viewports = [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
] as const;

for (const viewport of viewports) {
  test(`Rawag Plus plans stay usable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/pricing");
    const main = page.locator("main[dir='rtl']");
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    const hero = main.getByRole("heading", { level: 1 }).locator("xpath=ancestor::section[1]");
    const heroShell = hero.locator("xpath=..");
    await expect(heroShell).toHaveCSS("max-width", "1440px");
    const heroBounds = await heroShell.boundingBox();
    expect(heroBounds).not.toBeNull();
    expect(heroBounds!.width).toBeLessThanOrEqual(Math.min(1440, viewport.width) + 1);
    expect(heroBounds!.x).toBeGreaterThanOrEqual(-1);
    expect(heroBounds!.x + heroBounds!.width).toBeLessThanOrEqual(viewport.width + 1);
    await expect(page.locator("#plus-plans")).toBeVisible();
    expect(await main.getAttribute("lang")).toBe("fa");

    const boundaries = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(boundaries.document).toBeLessThanOrEqual(boundaries.viewport + 1);

    const planCards = page.locator("#plus-plans article");
    await expect(planCards).toHaveCount(3);

    for (const locator of [main.getByRole("heading", { level: 1 }), page.locator("#plus-plans"),
      planCards.first(), page.locator("#plus-addons")]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    }

    const columns = await page.locator("#plus-plans article").first().evaluate(el =>
      getComputedStyle(el.parentElement!).gridTemplateColumns.split(" ").filter(Boolean).length);
    expect(columns).toBe(viewport.width <= 720 ? 1 : viewport.width <= 1080 ? 2 : 3);

    const switchGroup = page.getByRole("group", { name: "انتخاب دوره اشتراک" });
    await expect(switchGroup).toBeVisible();
    for (const label of ["۱ ماهه", "۳ ماهه", "۶ ماهه", "۱ ساله"]) {
      const button = switchGroup.getByRole("button", { name: label });
      await expect(button).toBeVisible();
      if (viewport.width <= 720) {
        const box = await button.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
      }
    }
    await switchGroup.getByRole("button", { name: "۱ ساله" }).click();
    await expect(switchGroup.getByRole("button", { name: "۱ ساله" })).toHaveAttribute("aria-pressed", "true");
    await expect(planCards.first()).toContainText("۱ ساله");

    const filterGroup = page.getByRole("group", { name: "دسته‌بندی خدمات جانبی" });
    await expect(filterGroup).toBeVisible();
    const toolbarBounds = await filterGroup.locator("xpath=..").boundingBox();
    const filterBounds = await filterGroup.boundingBox();
    expect(toolbarBounds).not.toBeNull();
    expect(filterBounds).not.toBeNull();
    expect(filterBounds!.width).toBeLessThanOrEqual(toolbarBounds!.width + 1);
    const centeredDifference = Math.abs(
      filterBounds!.x + filterBounds!.width / 2 -
      (toolbarBounds!.x + toolbarBounds!.width / 2)
    );
    expect(centeredDifference).toBeLessThanOrEqual(3);
    if (viewport.width === 1440) {
      expect(filterBounds!.width).toBeLessThan(toolbarBounds!.width * 0.85);
    }
    const initialIds = await page.locator("#plus-addons article").evaluateAll(nodes =>
      nodes.map(node => node.getAttribute("aria-label")));
    const initialSrc = await page.locator("#plus-addons article img").first().getAttribute("src");
    await filterGroup.getByRole("button", { name: "کشف و ارتباط" }).click();
    await expect(filterGroup.getByRole("button", { name: "کشف و ارتباط" }))
      .toHaveAttribute("aria-pressed", "true");
    await filterGroup.getByRole("button", { name: "همه خدمات" }).click();
    await expect(page.locator("#plus-addons article")).toHaveCount(18);
    expect(await page.locator("#plus-addons article").evaluateAll(nodes =>
      nodes.map(node => node.getAttribute("aria-label")))).toEqual(initialIds);
    expect(await page.locator("#plus-addons article img").first().getAttribute("src")).toBe(initialSrc);


    await page.getByRole("button", { name: "بازکردن جست‌وجوی خدمات" }).click();
    await expect(page.getByRole("searchbox", { name: "جست‌وجو میان خدمات جانبی" })).toBeVisible();
    await page.getByRole("button", { name: "بستن جست‌وجوی خدمات" }).click();

    const detail = page.getByRole("button", { name: /خرید و توضیحات/ }).first();
    await detail.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (const name of ["این خدمت شامل چه مواردی است؟", "چطور دریافتش می‌کنی؟", "قبل از خرید بدان"]) {
      await expect(dialog.getByRole("heading", { name })).toBeVisible();
    }
    await expect(dialog.getByText("دقیقاً چه چیزی دریافت می‌کنی؟")).toBeVisible();
    await expect(dialog.getByText("فروش این خدمت هنوز فعال نیست.")).toBeVisible();
    const firstCardImage = page.locator("#plus-addons article img").first();
    await expect(firstCardImage).toHaveAttribute("width", "256");
    await expect(firstCardImage).toHaveAttribute("height", "256");
    const cardImageSrc = await firstCardImage.getAttribute("src");
    await expect(dialog.locator("img")).toHaveAttribute("src", cardImageSrc!);
    const scrollArea = dialog.locator("[class*='dialogContent']");
    await expect(scrollArea).toHaveCSS("overflow-y", "auto");
    const modal = await dialog.boundingBox();
    expect(modal).not.toBeNull();
    expect(modal!.x).toBeGreaterThanOrEqual(-1);
    expect(modal!.x + modal!.width).toBeLessThanOrEqual(viewport.width + 1);
    await dialog.getByRole("button", { name: "بستن جزئیات" }).click();
    await expect(dialog).toBeHidden();
  });
}
