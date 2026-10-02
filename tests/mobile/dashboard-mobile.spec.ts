import { expect, test } from "@playwright/test";

const viewports = [
  { width: 320, height: 720 },
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1440, height: 900 },
] as const;

for (const viewport of viewports) {
  test(`dashboard phase 7 stays usable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/__e2e/dashboard-mobile?workspace=workspace-fixture");

    await expect(page.getByTestId("mobile-dashboard-fixture")).toBeVisible();

    const overflow = await page.evaluate(() => ({
      documentScrollWidth: document.documentElement.scrollWidth,
      documentClientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      bodyClientWidth: document.body.clientWidth,
    }));
    expect(overflow.documentScrollWidth).toBeLessThanOrEqual(overflow.documentClientWidth + 1);
    expect(overflow.bodyScrollWidth).toBeLessThanOrEqual(overflow.bodyClientWidth + 1);

    const mobileNav = page.getByRole("navigation", { name: "ناوبری اصلی موبایل" });
    const desktopSidebar = page.locator("aside.lg\\:block").first();

    if (viewport.width < 1024) {
      await expect(mobileNav).toBeVisible();
      await expect(desktopSidebar).toBeHidden();

      const productsHref = await mobileNav.getByRole("link", { name: /محصولات/ }).getAttribute("href");
      expect(productsHref).toContain("view=products");
      expect(productsHref).toContain("workspace=workspace-fixture");

      const inputFontSize = await page.getByTestId("mobile-input").evaluate(
        (element) => getComputedStyle(element).fontSize,
      );
      expect(inputFontSize).toBe("16px");

      const moreButton = mobileNav.getByRole("button", { name: "بیشتر" });
      await moreButton.click();
      const moreDialog = page.getByRole("dialog", { name: "منوی بیشتر داشبورد" });
      await expect(moreDialog).toBeVisible();
      await expect(moreDialog.getByText("رواج پلاس و اشتراک", { exact: true })).toBeVisible();
      await expect(moreDialog.getByText("هویت و نمایش عمومی", { exact: true })).toBeVisible();
      await expect(moreDialog.getByText("تنظیمات حساب", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "بستن منو" })).toBeFocused();

      await page.keyboard.press("Escape");
      await expect(moreDialog).toBeHidden();
      await expect(moreButton).toBeFocused();

      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const actionBox = await page.getByTestId("fixture-last-action").boundingBox();
      const navBox = await mobileNav.boundingBox();
      expect(actionBox).not.toBeNull();
      expect(navBox).not.toBeNull();
      expect(actionBox!.bottom).toBeLessThanOrEqual(navBox!.top + 1);
    } else {
      await expect(mobileNav).toBeHidden();
      await expect(desktopSidebar).toBeVisible();
    }
  });
}
