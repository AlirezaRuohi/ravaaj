import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const base = process.env.DASHBOARD_QA_URL;
const cdp = process.env.DASHBOARD_QA_CDP;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base ?? "") || !/^http:\/\/127\.0\.0\.1:\d+$/.test(cdp ?? "")) {
  throw new Error("Dashboard measurements require loopback app and Chromium addresses.");
}
const alpha = "ravaajqaalpha";
const bravo = "ravaajqabravo";
const workspace = alpha + "personal";
const product = "Alpha personal fixture product";
const orgProduct = "Alpha organization fixture product";
const password = process.env.DASHBOARD_QA_PASSWORD;
const variant = process.env.DASHBOARD_QA_VARIANT;
const output = process.env.DASHBOARD_QA_OUTPUT;
async function closeWithDeadline(resource) {
  let timer;
  try {
    await Promise.race([
      resource.close(),
      new Promise(resolve => { timer = setTimeout(resolve, 5_000); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
const routes = {
  products: "/api/me/products",
  messages: "/api/me/discussions",
  "for-me": "/api/me/overview",
};
const texts = {
  products: product,
  messages: "موردی مطابق این فیلتر پیدا نشد",
  "for-me": "رواج، مخصوص تو",
};

function matchView(view, scope = workspace) {
  return `/me?view=${view}&workspace=${scope}`;
}

async function signIn(context, user) {
  const response = await context.request.post(base + "/api/auth/password-login", {
    data: { identifier: user + "@example.test", channel: "email", password },
    headers: { Origin: base },
  });
  const result = await response.json();
  assert.ok(response.ok() && result.ok, "Fixture sign-in failed with " + response.status() + " " + (result.message ?? ""));
}

async function ready(page, text) {
  await page.locator("main").getByText(text, { exact: true }).first().waitFor({ state: "visible", timeout: 15_000 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function boot() {
  const browser = await chromium.connectOverCDP(cdp, { timeout: 12_000 });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordHar: { path: output + ".har", mode: "minimal", content: "omit" },
  });
  await context.addInitScript(() => {
    window.dashboardQA = { commits: 0, start: 0, renderedAt: 0, renderers: 0 };
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      inject() { return ++window.dashboardQA.renderers; },
      onCommitFiberRoot() { window.dashboardQA.commits++; },
      onCommitFiberUnmount() {},
    };
  });
  const page = await context.newPage();
  const events = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== base) return;
    if (url.pathname.startsWith("/api/") || url.searchParams.has("_rsc")) {
      events.push({ path: url.pathname, method: request.method(), rsc: url.searchParams.has("_rsc") });
    }
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const mobile = page.getByRole("navigation", { name: "ناوبری اصلی موبایل" });
  const link = view => mobile.locator(`a[href^="/me?view=${view}"]`);
  const results = { variant, clicks: [], checks: {}, errors };
  async function capture(view, group) {
    const rowStart = events.length;
    const commits = await page.evaluate(() => window.dashboardQA.commits);
    await link(view).evaluate((element, expected) => {
      element.addEventListener("click", () => {
        window.dashboardQA.start = performance.now();
        window.dashboardQA.renderedAt = 0;
        const tick = () => {
          const main = document.querySelector("main");
          const match = main && [...main.querySelectorAll("h1,h2,h3,h4,p,strong,span")]
            .some(node => node.textContent.trim() === expected && node.getClientRects().length > 0);
          if (match) requestAnimationFrame(() => { window.dashboardQA.renderedAt = performance.now(); });
          else if (performance.now() - window.dashboardQA.start < 14000) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, { once: true });
    }, texts[view]);
    await link(view).click();
    await ready(page, texts[view]);
    // A correct title can be visible while skeletons remain. Capture the API window separately.
    await page.waitForTimeout(240);
    const counters = await page.evaluate(() => ({
      ms: window.dashboardQA.renderedAt - window.dashboardQA.start,
      commits: window.dashboardQA.commits,
      renderers: window.dashboardQA.renderers,
    }));
    assert.ok(counters.ms > 0, "No measured visible content for " + view);
    const requests = events.slice(rowStart);
    const row = { group, view, clickToVisibleMs: Number(counters.ms.toFixed(1)),
      commits: counters.renderers ? counters.commits - commits : null,
      resourceReads: requests.filter(event => event.path === routes[view] && event.method === "GET").length,
      meApiReads: requests.filter(event => event.path.startsWith("/api/me/") && event.method === "GET").length,
      rscRequests: requests.filter(event => event.rsc).length };
    results.clicks.push(row);
    return row;
  }
  try {
    await signIn(context, alpha);
    await page.goto(base + matchView("for-me"), { waitUntil: "domcontentloaded" });
    await ready(page, texts["for-me"]);
    await page.waitForTimeout(500);
    await capture("products", "cold");
    await capture("messages", "cold");
    for (let i = 0; i < 5; i++) {
      await capture("products", "warm");
      await capture("messages", "warm");
    }
    if (variant === "candidate") {
      const warm = results.clicks.filter(row => row.view === "products" && row.group === "warm");
      assert.ok(warm.every(row => row.resourceReads === 0 && row.rscRequests === 0), "Warm products refetched");
      results.checks.warmReadReuse = true;

      await page.goBack();
      await ready(page, product);
      await page.goForward();
      await ready(page, texts.messages);
      results.checks.backForward = true;

      let delayedReads = 0;
      const slow = async route => {
        delayedReads++;
        await new Promise(resolve => setTimeout(resolve, 550));
        await route.continue().catch(() => {});
      };
      await page.route("**/api/me/products?*", slow);
      await page.goto(base + matchView("for-me"), { waitUntil: "domcontentloaded" });
      await ready(page, texts["for-me"]);
      await link("products").click();
      await page.waitForTimeout(85);
      await link("messages").click();
      await link("products").click();
      await ready(page, product);
      assert.equal(delayedReads, 1);
      results.checks.rapidSwitchWithSlowRead = true;
      await page.unroute("**/api/me/products?*", slow);

      await context.setOffline(true);
      await link("messages").click();
      await link("products").click();
      await ready(page, product);
      results.checks.offlineWarmVisit = true;
      await context.setOffline(false);

      // Use the existing dashboard UI and real write route to invalidate the shared list.
      const saved = await page.evaluate(async slug => {
        const response = await fetch("/api/interactions", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType: "product", slug, type: "save", desiredState: true }),
        });
        return { status: response.status, ok: response.ok };
      }, workspace);
      assert.ok(saved.ok, "Fixture bookmark could not be created: " + saved.status);
      await page.goto(base + matchView("saved"), { waitUntil: "domcontentloaded" });
      await ready(page, product);
      const remove = page.getByRole("button", { name: "حذف از داشبورد", exact: true }).first();
      await remove.click();
      await page.getByRole("button", { name: "حذف", exact: true }).last().click();
      await page.locator("main").getByText(product, { exact: true }).first().waitFor({ state: "hidden" });
      await page.goBack();
      await ready(page, product);
      await page.goForward();
      await ready(page, "هنوز چیزی ذخیره نکرده‌ای. از کارت هر محصول، نیاز یا همراهی دکمه ذخیره را بزن.");
      results.checks.invalidationAfterRemove = true;

      await page.goto(base + matchView("products", alpha + "organization"), { waitUntil: "domcontentloaded" });
      await ready(page, orgProduct);
      assert.equal(await page.locator("main").getByText(product, { exact: true }).count(), 0);
      const statuses = await page.evaluate(async other => {
        const denied = await fetch("/api/me/overview?workspaceId=" + other + "organization");
        const mismatched = await fetch("/api/me/products", { headers: { "x-ravaaj-dashboard-viewer": other } });
        const payload = await mismatched.json();
        return { deniedStatus: denied.status, loggedIn: payload.loggedIn, products: payload.products };
      }, bravo);
      assert.deepEqual(statuses, { deniedStatus: 403, loggedIn: false, products: [] });
      results.checks.workspaceAndViewerIsolation = true;
      await page.getByRole("button", { name: "مشاهده و مدیریت", exact: true }).click();
      await page.locator("[data-product-dashboard]").getByText(orgProduct, { exact: true }).first().waitFor({ state: "visible" });
      results.checks.lazyProductManagement = true;

      await page.getByRole("button", { name: "منوی پروفایل" }).click();
      await page.getByRole("button", { name: "خروج از حساب", exact: true }).click();
      await page.waitForURL(base + "/");
      await page.goto(base + matchView("products"), { waitUntil: "domcontentloaded" });
      assert.match(page.url(), /\/auth/);
      await signIn(context, bravo);
      await page.goto(base + matchView("products", bravo + "personal"), { waitUntil: "domcontentloaded" });
      await ready(page, "Bravo personal fixture product");
      assert.equal(await page.locator("main").getByText(product, { exact: true }).count(), 0);
      results.checks.logoutAndSecondAccount = true;
    }
  } catch (error) {
    results.failure = String(error);
    results.urlAtFailure = page.url();
    results.visibleTextAtFailure = (await page.locator("body").innerText({ timeout: 3000 }).catch(() => "")).slice(0, 2200);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(output + ".json", JSON.stringify(results, null, 2) + "\n");
    await closeWithDeadline(context);
    await closeWithDeadline(browser);
  }
}
boot().then(() => process.exit(process.exitCode ?? 0)).catch(error => { console.error(error); process.exit(1); });
