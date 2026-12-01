import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const progress = "[data-navigation-progress]";
const surface = "[data-navigation-placeholder]";
const skeleton = `${surface} [data-route-loading]`;

function visibleLink(page: Page, href: string) {
  return page.locator(`a[href="${href}"]:visible`).first();
}

async function waitForLinkHydration(page: Page, href: string) {
  await page.waitForFunction((target) => {
    return Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).some((anchor) => (
      anchor.getAttribute("href") === target && anchor.getClientRects().length > 0
      && Object.keys(anchor).some((key) => key.startsWith("__reactProps$"))
    ));
  }, href);
}

async function pausePageResponse(page: Page, pathname: string) {
  let unblock = () => {};
  const hold = new Promise<void>((resolve) => { unblock = resolve; });
  let requests = 0;
  await page.route((url) => url.pathname.replace(/\/$/, "") === pathname, async (route) => {
    requests += 1;
    await hold;
    await route.continue().catch(() => {});
  });
  return { unblock, requests: () => requests };
}

test("slow navigation shows feedback, retains the header and clears on commit", async ({ page }) => {
  const hold = await pausePageResponse(page, "/products");
  try {
    await page.goto("/");
    const originalDocument = await page.evaluate(() => performance.timeOrigin);
    await waitForLinkHydration(page, "/products");
    await visibleLink(page, "/products").click({ noWaitAfter: true });
    await expect(page.locator(progress)).toBeVisible();
    await expect(page.locator(`${skeleton}[data-route-loading="list"]`)).toBeVisible();
    await expect(page.locator(`${skeleton} [data-skeleton-layout="products-grid"]`)).toBeVisible();
    await expect(page.locator("header").first()).toBeVisible();
    await expect.poll(hold.requests).toBeGreaterThan(0);
    hold.unblock();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator(progress)).toHaveCount(0);
    await expect(page.locator(skeleton)).toHaveCount(0);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(originalDocument);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.locator(progress)).toHaveCount(0);
  } finally {
    hold.unblock();
  }
});

test("a loading widget in the old page cannot block the destination skeleton or remain interactive", async ({ page }) => {
  const hold = await pausePageResponse(page, "/products");
  try {
    await page.goto("/");
    await waitForLinkHydration(page, "/products");
    const main = page.locator("main").first();
    await main.evaluate((element) => {
      const widget = document.createElement("button");
      widget.dataset.routeLoading = "list";
      widget.textContent = "Old loading widget";
      element.prepend(widget);
    });

    const headerLink = page.locator('header nav a[href="/products"]:visible').first();
    await headerLink.click({ noWaitAfter: true });
    const pending = page.locator(`${skeleton}[data-route-loading="list"]`);
    await expect(pending).toBeVisible();
    await expect(main).toHaveCSS("visibility", "hidden");
    await expect(main).toHaveAttribute("inert", "");
    await expect(page.locator("footer").last()).toBeHidden();
    expect(await main.locator("[data-route-loading]").evaluate((element) => {
      (element as HTMLElement).focus();
      return document.activeElement === element;
    })).toBe(false);
    expect((await page.locator(surface).boundingBox())!.y).toBe(0);
    const header = (await page.locator("#site-header").boundingBox())!;
    expect((await pending.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    await headerLink.click({ trial: true });

    hold.unblock();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.locator(surface)).toHaveCount(0);
    await expect(main).toBeVisible();
    await expect(main).not.toHaveAttribute("inert");
  } finally {
    hold.unblock();
  }
});

test("a second desktop navigation cancels the earlier skeleton", async ({ page }) => {
  const products = await pausePageResponse(page, "/products");
  const campaigns = await pausePageResponse(page, "/hamrahi");
  try {
    await page.goto("/");
    await waitForLinkHydration(page, "/products");
    await visibleLink(page, "/products").click({ noWaitAfter: true });
    await expect(page.locator(`${skeleton}[data-route-loading="list"]`)).toBeVisible();
    await page.locator('header nav a[href="/hamrahi"]:visible').first().click({ noWaitAfter: true });
    await expect(page.locator(`${skeleton}[data-route-loading="campaigns"]`)).toBeVisible();
    await expect(page.locator("main").first()).toHaveAttribute("inert", "");
    campaigns.unblock();
    await expect(page).toHaveURL(/\/hamrahi$/);
    await expect(page.locator(progress)).toHaveCount(0);
    await expect(page.locator(skeleton)).toHaveCount(0);
  } finally {
    products.unblock();
    campaigns.unblock();
  }
});

test("a stalled navigation offers retry while work is still pending", async ({ page }) => {
  const hold = await pausePageResponse(page, "/needs");
  try {
    await page.goto("/");
    await waitForLinkHydration(page, "/needs");
    await visibleLink(page, "/needs").click({ noWaitAfter: true });
    await expect(page.locator(`${skeleton}[data-route-loading="needs-list"]`)).toBeVisible();
    const alert = page.locator("[data-navigation-delay]");
    await expect(alert.getByRole("link", { name: "تلاش دوباره" })).toHaveAttribute("href", /\/needs$/, { timeout: 15_000 });
    await expect(page.locator(progress)).toBeVisible();
    await expect(page.locator(skeleton)).toBeVisible();
    await expect(page.locator("main").first()).toBeHidden();
    hold.unblock();
    await expect(page).toHaveURL(/\/needs$/);
    await expect(alert).toHaveCount(0);
    await expect(page.locator(progress)).toHaveCount(0);
  } finally {
    hold.unblock();
  }
});

for (const width of [393, 768]) {
  test(`the ${width}px menu and skeleton remain usable with reduced motion and recover when offline`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    const hold = await pausePageResponse(page, "/needs");
    try {
      await page.goto("/");
      const menu = page.getByRole("button", { name: "باز کردن منوی اصلی رواج" });
      await expect(async () => {
        await menu.click();
        await expect(page.locator("#ravaj-mobile-menu")).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 5_000 });
      await page.locator('#ravaj-mobile-menu a[href="/needs"]').click({ noWaitAfter: true });
      const pending = page.locator(`${skeleton}[data-route-loading="needs-list"]`);
      await expect(pending).toBeVisible();
      await expect(page.locator(surface)).toHaveCSS("background-color", "rgb(251, 249, 255)");
      await expect(pending.locator(".bg-white").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(page.locator(progress)).toHaveCSS("animation-name", "none");
      const header = (await page.locator("#site-header").boundingBox())!;
      const loading = (await pending.boundingBox())!;
      expect(loading.width).toBeLessThanOrEqual(width);
      expect(loading.y).toBeGreaterThanOrEqual(header.y + header.height);
      await menu.click({ trial: true });
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      await expect(page.locator("[data-navigation-delay]")).toContainText("ارتباط اینترنت قطع شد");
      await expect(page.locator("[data-navigation-delay]")).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(pending).toHaveCount(0);
      await expect(page.locator(progress)).toHaveCount(0);
      await expect(page.locator("main").first()).toBeVisible();
      await expect(page.locator("main").first()).not.toHaveAttribute("inert");
    } finally {
      hold.unblock();
    }
  });
}

test("header search tracks programmatic navigation and preserves its URL", async ({ page }) => {
  const hold = await pausePageResponse(page, "/search");
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "باز کردن جستجو در رواج" }).filter({ visible: true }).first().click();
    const search = page.getByLabel("عبارت جستجو در رواج", { exact: true }).filter({ visible: true }).first();
    await search.fill("رواج");
    await search.press("Enter");
    await expect(page.locator(progress)).toBeVisible();
    await hold.unblock();
    await expect(page).toHaveURL((url) => url.pathname === "/search" && url.searchParams.get("q") === "رواج");
    await expect(page.locator(progress)).toHaveCount(0);
  } finally {
    hold.unblock();
  }
});

test("services keeps the same header when opening a service detail", async ({ page }) => {
  await page.goto("/services");
  await waitForLinkHydration(page, "/services/design");
  const header = page.locator("#site-header");
  await header.evaluate((element) => { element.dataset.testInstance = "shared"; });

  await visibleLink(page, "/services/design").click();
  await expect(page).toHaveURL(/\/services\/design$/);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(header).toHaveAttribute("data-test-instance", "shared");
});

test("signed-in dashboard and form links preserve the user session", async ({ page, baseURL }) => {
  const fixture = process.env.RAVAAJ_NAV_TEST_FIXTURE;
  test.skip(!fixture || !baseURL?.startsWith("http://127.0.0.1:"), "Requires a synthetic local user.");
  const session = JSON.parse(readFileSync(fixture!, "utf8")) as { sid: string };
  await page.context().addCookies([{ name: "ravaj_session", value: session.sid, url: baseURL! }]);
  await page.goto("/me");
  await expect(page).toHaveURL(/\/me(?:[?#]|$)/);
  for (const view of ["product-submit", "need-submit", "hamrahi-submit"]) {
    await page.goto("/");
    await waitForLinkHydration(page, `/me?view=${view}`);
    await visibleLink(page, `/me?view=${view}`).click({ noWaitAfter: true });
    await expect(page).toHaveURL((url) => url.pathname === "/me" && url.searchParams.get("view") === view);
    await expect(page.locator('main input:visible:not([type="hidden"]):not([type="file"]), main textarea:visible').first()).toBeEnabled();
    await expect(page.locator(progress)).toHaveCount(0);
  }
});

test("the footer opens the magazine without replacing the document", async ({ page }) => {
  await page.goto("/");
  const documentTime = await page.evaluate(() => performance.timeOrigin);
  await waitForLinkHydration(page, "/blog");
  await page.locator('footer a[href="/blog"]:visible').first().click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator("main h1, h1").first()).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentTime);
});

test("public hamrahi API returns real list data with pagination", async ({ request }) => {
  const response = await request.get("/api/hamrahi?page=1&limit=8&sort=suggested");
  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(Array.isArray(data.items)).toBe(true);
  expect(typeof data.total).toBe("number");
  expect(data.total).toBeGreaterThanOrEqual(data.items.length);
  expect(data.items.length).toBeLessThanOrEqual(8);
  if (data.total > 0) expect(data.items.length).toBeGreaterThan(0);
});

test("public destinations use distinct layouts under slow navigation", async ({ page }) => {
  for (const [path, layout] of [["/products", "products-grid"], ["/needs", "needs-grid"], ["/hamrahi", "campaign-grid"], ["/blog", "magazine-grid"], ["/weekly-discovery", "weekly-ranking"]]) {
    const hold = await pausePageResponse(page, path);
    try {
      await page.goto("/");
      await waitForLinkHydration(page, path);
      await visibleLink(page, path).click({ noWaitAfter: true });
      await expect(page.locator(`[data-navigation-placeholder] [data-skeleton-layout="${layout}"], main [data-skeleton-layout="${layout}"]`).first()).toBeVisible();
      hold.unblock();
      await expect(page).toHaveURL((url) => url.pathname === path);
      await expect(page.locator(progress)).toHaveCount(0);
    } finally {
      hold.unblock();
      await page.unrouteAll({ behavior: "wait" });
    }
  }
});
