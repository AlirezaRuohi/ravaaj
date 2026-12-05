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
    await page.goto("/e2e-fixtures/dashboard-mobile?workspace=workspace-fixture");

    const fixture = page.getByTestId("mobile-dashboard-fixture");
    await expect(fixture).toBeVisible();
    await expect(page.getByTestId("broken-image-fallback")).toBeVisible();
    expect(await fixture.evaluate((element) => element.closest('[dir="rtl"]')?.getAttribute("dir"))).toBe("rtl");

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

      const moreButton = mobileNav.getByRole("button", { name: "بیشتر", exact: true });
      await moreButton.click();
      const moreDialog = page.getByRole("dialog", { name: "منوی داشبورد" });
      await expect(moreDialog).toBeVisible();
      await expect(page.getByRole("button", { name: "بستن منو", exact: true })).toBeFocused();
      await expect(moreDialog.getByText("رواج پلاس و اشتراک", { exact: true })).toHaveCount(0);
      await expect(moreDialog.getByText("ابزارهای رشد", { exact: true })).toHaveCount(0);
      await moreDialog.getByRole("button", { name: /^پیگیری‌های من/ }).click();
      await expect(moreDialog.getByRole("link", { name: /پروفایل‌های دنبال‌شده/ })).toHaveAttribute("href", /view=followed-people/);
      await moreDialog.getByRole("button", { name: /^هویت عمومی/ }).click();
      await expect(moreDialog.getByRole("link", { name: /هویت و نمایش عمومی/ })).toBeVisible();
      await moreDialog.getByRole("button", { name: /^اعلان‌ها/ }).click();
      await expect(moreDialog.getByRole("link", { name: /^اعلان‌ها/ })).toHaveAttribute("href", /view=notifications/);
      await expect(moreDialog.getByRole("link", { name: /تنظیمات اعلان/ })).toHaveAttribute("href", /view=notification-settings/);

      await page.keyboard.press("Escape");
      await expect(moreDialog).toBeHidden();
      await expect(moreButton).toBeFocused();

      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const actionBox = await page.getByTestId("fixture-last-action").boundingBox();
      const navBox = await mobileNav.boundingBox();
      expect(actionBox).not.toBeNull();
      expect(navBox).not.toBeNull();
      expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
    } else {
      await expect(mobileNav).toBeHidden();
      await expect(desktopSidebar).toBeVisible();
    }
  });
}

test("dashboard phase 7 survives a 200 percent zoom equivalent without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/e2e-fixtures/dashboard-mobile?workspace=workspace-fixture");
  await expect(page.getByTestId("mobile-dashboard-fixture")).toBeVisible();

  // Inject zoom through a stylesheet after the page is hydrated. Mutating the
  // SSR-owned <html style> attribute directly can itself trigger Next's dev
  // hydration overlay and invalidate the accessibility interaction checks.
  await page.addStyleTag({ content: "html { zoom: 2; }" });

  await page.getByTestId("fixture-last-action").scrollIntoViewIfNeeded();

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
    bodyClientWidth: document.body.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.bodyClientWidth + 1);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`landing scroll respects the ${reducedMotion} preference and keeps keyboard navigation`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await expect(page.locator("#ravaj-hero-title")).toBeVisible();
    const root = page.locator("html");
    await expect(root).toHaveClass(/\blenis\b/);
    await expect(root).not.toHaveClass(/ravaj-smooth-scroll-active/);

    await page.evaluate(() => {
      window.addEventListener("wheel", (event) => {
        queueMicrotask(() => {
          document.documentElement.dataset.testWheelPrevented = String(event.defaultPrevented);
        });
      }, { once: true, passive: true });
    });
    await page.mouse.move(24, 240);
    await page.mouse.wheel(0, 180);
    await expect(root).toHaveAttribute("data-test-wheel-prevented", String(reducedMotion === "no-preference"));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await page.keyboard.press("Home");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}

for (const width of [390, 1440]) {
  test(`returning from the dashboard uses the home header and hero spacing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    let releaseHome = () => {};
    const holdHome = new Promise<void>((resolve) => { releaseHome = resolve; });
    await page.route((url) => url.pathname === "/", async (route) => {
      await holdHome;
      await route.continue().catch(() => {});
    });

    try {
      await page.goto("/e2e-fixtures/dashboard-mobile?workspace=workspace-fixture");
      await expect(page.getByTestId("mobile-dashboard-fixture")).toBeVisible();
      const documentTime = await page.evaluate(() => performance.timeOrigin);
      if (width < 1024) await page.getByRole("button", { name: "باز کردن منو", exact: true }).click();
      await page.getByRole("link", { name: "رفتن به صفحه اصلی رواج", exact: true }).click({ noWaitAfter: true });
      const surface = page.locator("[data-navigation-placeholder]");
      const header = surface.locator("[data-navigation-home-header]");
      const copy = surface.locator('[data-skeleton-layout="home-discovery"] [data-home-hero-copy]');
      await expect(header).toBeVisible();
      await expect(copy).toBeVisible();
      await expect(page.locator(".dashboard-shell")).toHaveAttribute("inert", "");
      await expect(page.locator("[data-dashboard-topbar]")).toBeHidden();
      const headerBox = (await header.boundingBox())!;
      const copyBox = (await copy.boundingBox())!;
      const gap = copyBox.y - headerBox.y - headerBox.height;
      expect(gap).toBeGreaterThanOrEqual(16);
      expect(gap).toBeLessThanOrEqual(32);

      releaseHome();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator("#ravaj-hero-title")).toBeVisible();
      await expect(surface).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      const liveCopy = (await page.locator("#ravaj-hero [data-home-hero-copy]").boundingBox())!;
      const liveHeader = (await page.locator("#site-header").boundingBox())!;
      expect(Math.abs((liveCopy.y - liveHeader.y - liveHeader.height) - gap)).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentTime);
    } finally {
      releaseHome();
    }
  });
}
