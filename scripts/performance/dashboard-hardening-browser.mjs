import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "@playwright/test";

const { DASHBOARD_QA_URL: base, DASHBOARD_QA_CDP: cdp, DASHBOARD_QA_OUTPUT: output, DASHBOARD_QA_PASSWORD: password } = process.env;
assert.match(base ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
assert.match(cdp ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
assert.ok(output && password);

const alpha = "ravaajqaalpha";
const workspace = alpha + "personal";
const org = alpha + "organization";
const order = "RVJ-PAY-HARDENING-ALPHA";
const receipt = "Alpha QA card receipt";
const personalProduct = "Alpha personal fixture product";
const localUrl = (view, extra = "") => base + "/me?view=" + view + "&workspace=" + workspace + extra;
const result = { checks: {}, focus: {}, requestWaterfall: [], pageErrors: [] };
const browser = await chromium.connectOverCDP(cdp);
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const cdpSession = await context.newCDPSession(page);
await cdpSession.send("Performance.enable");
await cdpSession.send("Network.enable");
const networkRequests = new Map();
cdpSession.on("Network.requestWillBeSent", event => {
  const url = new URL(event.request.url);
  if (url.origin !== base || !url.pathname.startsWith("/api/")) return;
  networkRequests.set(event.requestId, {
    path: url.pathname, method: event.request.method, start: event.timestamp,
  });
});
cdpSession.on("Network.responseReceived", event => {
  const row = networkRequests.get(event.requestId);
  if (row) row.status = event.response.status;
});
cdpSession.on("Network.loadingFinished", event => {
  const row = networkRequests.get(event.requestId);
  if (!row) return;
  networkRequests.delete(event.requestId);
  const { start, ...request } = row;
  result.requestWaterfall.push({ ...request, start, durationMs: Number(((event.timestamp - start) * 1000).toFixed(2)), bytes: event.encodedDataLength });
});
cdpSession.on("Network.loadingFailed", event => networkRequests.delete(event.requestId));
page.on("pageerror", error => result.pageErrors.push(error.message));
page.setDefaultTimeout(10_000);
const heading = (name) => page.getByRole("heading", { name, exact: true }).first();
const visibleText = (text) => page.locator("main").getByText(text, { exact: true }).first().waitFor({ state: "visible" });
const nav = page.getByRole("navigation", { name: "ناوبری داشبورد", exact: true });
const link = view => nav.locator(`a[href*="view=${view}&"], a[href$="view=${view}"]`).first();
const waitGet = (path, method = "GET") => page.waitForResponse(response =>
  new URL(response.url()).pathname === path && response.request().method() === method && response.ok());
const go = (view, extra) => page.goto(localUrl(view, extra), { waitUntil: "domcontentloaded" });
const reads = (path) => result.requestWaterfall.filter(row => row.path === path && row.method === "GET").length;
const settle = () => page.waitForTimeout(400);
const navigate = async view => {
  await link(view).click();
  await page.waitForURL(url => url.searchParams.get("view") === view);
};
async function scenario(name, action) {
  try {
    await action();
    result.checks[name] = { passed: true };
  } catch (error) {
    result.checks[name] = { passed: false, error: String(error), path: new URL(page.url()).pathname };
    console.error(name, error.message);
    process.exitCode = 1;
  }
}
async function api(path, method = "GET", body) {
  return page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(path, {
      method, headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  }, { path, method, body });
}
function requireStatus(response, expected) {
  assert.equal(response.status, expected, JSON.stringify(response.body)?.slice(0, 260));
  return response.body;
}

try {
  const login = await context.request.post(base + "/api/auth/password-login", {
    data: { identifier: alpha + "@example.test", channel: "email", password }, headers: { Origin: base },
  });
  assert.ok(login.ok() && (await login.json()).ok);
  await scenario("fresh focus does not refetch products", async () => {
    await go("products");
    await visibleText(personalProduct);
    await settle();
    const before = reads("/api/me/products");
    await page.evaluate(() => {
      for (let i = 0; i < 3; i++) window.dispatchEvent(new Event("focus"));
    });
    await settle();
    result.focus.freshProductReads = reads("/api/me/products") - before;
    assert.equal(result.focus.freshProductReads, 0);
  });

  await scenario("product card, Back, Forward, reload and workspace navigation", async () => {
    await go("products", "&tab=live");
    await visibleText(personalProduct);
    await page.getByRole("button", { name: "مشاهده و مدیریت", exact: true }).first().click();
    await page.waitForURL(url => url.searchParams.get("product") === workspace);
    await page.locator("[data-product-dashboard]").getByText(personalProduct, { exact: true }).first().waitFor();
    await page.goBack();
    await heading("محصولات من").waitFor();
    assert.equal(new URL(page.url()).searchParams.get("product"), null);
    await page.goForward();
    await page.waitForURL(url => url.searchParams.get("product") === workspace);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("[data-product-dashboard]").getByText(personalProduct, { exact: true }).first().waitFor();
    await go("products", "&product=" + workspace);
    await page.goto(base + "/me?view=products&workspace=" + org, { waitUntil: "domcontentloaded" });
    await page.waitForURL(url => url.searchParams.get("workspace") === org);
    assert.equal(new URL(page.url()).searchParams.get("product"), null);
    await visibleText("Alpha organization fixture product");
    assert.equal(await page.locator("main").getByText(personalProduct, { exact: true }).count(), 0);
    await page.goBack();
    await page.waitForURL(url => url.searchParams.get("workspace") === workspace);
    await visibleText(personalProduct);
  });

  await scenario("refund invalidates the warm support list and preserves receipt deep link", async () => {
    await go("support");
    await visibleText("Alpha fixture ticket");
    await settle();
    const original = reads("/api/me/support");
    await nav.getByRole("button", { name: /^مالی و پاداش/ }).click();
    await navigate("payments");
    await visibleText(receipt);
    page.once("dialog", dialog => dialog.accept());
    const refund = waitGet("/api/me/need-refund-requests", "POST");
    await page.getByRole("button", { name: "درخواست بازپرداخت", exact: true }).click();
    await refund;
    await page.getByText("درخواست بازپرداخت ثبت شد", { exact: true }).first().waitFor();
    await page.goBack();
    await visibleText("درخواست بازپرداخت حمایت نیاز - " + order);
    assert.ok(reads("/api/me/support") > original);
    await go("payments", "&payment=" + order);
    await page.locator("#payment-" + order).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("payment"), order);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("#payment-" + order).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("payment"), order);
    const replay = requireStatus(await api("/api/me/need-refund-requests", "POST", { orderCode: order }), 200);
    assert.equal(replay.duplicate, true);
  });

  await scenario("wallet and payment lists update in a second tab after verified receipt", async () => {
    await go("wallet");
    await visibleText("موجودی قابل استفاده");
    await settle();
    const before = reads("/api/me/wallet");
    const second = await context.newPage();
    try {
      const refresh = waitGet("/api/me/wallet");
      await second.goto(base + "/payment/success?order=" + order, { waitUntil: "domcontentloaded" });
      await refresh;
      await settle();
      assert.equal(reads("/api/me/wallet") - before, 1);
    } finally {
      await second.close();
    }
    await page.bringToFront();
    await settle();
    const fresh = reads("/api/me/wallet");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await settle();
    result.focus.freshWalletReads = reads("/api/me/wallet") - fresh;
    assert.equal(result.focus.freshWalletReads, 0);
    await page.waitForTimeout(5100);
    const expired = reads("/api/me/wallet");
    const refresh = waitGet("/api/me/wallet");
    await page.evaluate(() => {
      for (let i = 0; i < 3; i++) window.dispatchEvent(new Event("focus"));
    });
    await refresh;
    await settle();
    result.focus.expiredWalletReads = reads("/api/me/wallet") - expired;
    assert.equal(result.focus.expiredWalletReads, 1);
  });

  await scenario("wallet-only checkout debits the fixture and writes a real receipt", async () => {
    await go("wallet");
    await visibleText("موجودی قابل استفاده");
    const before = requireStatus(await api("/api/me/wallet?summary=1"), 200).wallet.cashBalance;
    await page.goto(base + "/payment/gateway?campaign=hardening-wallet-campaign&reward=open-support", { waitUntil: "domcontentloaded" });
    await page.getByLabel("استفاده از موجودی کیف پول").check();
    const paid = page.waitForResponse(response => new URL(response.url()).pathname === "/api/payments" && response.request().method() === "POST");
    await page.getByRole("button", { name: "پرداخت از کیف پول" }).click();
    const paymentResponse = await paid;
    if (!paymentResponse.ok()) {
      assert.fail((await paymentResponse.json()).message);
    }
    await page.waitForURL(url => url.pathname === "/payment/success" && url.searchParams.has("order"));
    const paidOrder = new URL(page.url()).searchParams.get("order");
    assert.match(paidOrder, /^RVJ-PAY-/);
    const list = requireStatus(await api("/api/me/payments"), 200);
    const receipt = list.payments.find(item => item.orderCode === paidOrder);
    assert.equal(receipt.status, "success");
    assert.equal(receipt.walletCashAmount, 50_000);
    const wallet = requireStatus(await api("/api/me/wallet?summary=1"), 200).wallet;
    assert.equal(wallet.cashBalance, before - 50_000);
  });

  await scenario("ticket create, thread error and retry, close and reopen", async () => {
    await go("support");
    const subject = "Hardening browser ticket";
    await page.getByRole("button", { name: /ثبت تیکت جدید/ }).first().click();
    await page.getByLabel("موضوع تیکت").fill(subject);
    await page.getByLabel("توضیحات", { exact: true }).fill("Dashboard support regression ticket.");
    const created = waitGet("/api/me/support", "POST");
    await page.getByRole("button", { name: "ثبت تیکت", exact: true }).click();
    await created;
    const ticket = page.getByRole("button", { name: new RegExp(subject) });
    await ticket.waitFor();
    await page.route(/\/api\/me\/support\/[^/?]+$/, route =>
      route.fulfill({ status: 503, json: { error: "QA thread unavailable" } }), { times: 1 });
    await ticket.click();
    await visibleText("QA thread unavailable");
    await page.getByRole("button", { name: "تلاش دوباره", exact: true }).first().click();
    await visibleText("Dashboard support regression ticket.");
    const closed = waitGet("/api/me/support", "PATCH");
    await page.getByRole("button", { name: "بستن تیکت", exact: true }).click();
    await closed;
    await visibleText("بسته شد");
    await page.getByPlaceholder("پیامت را بنویس…").fill("Please reopen this QA ticket.");
    const replied = page.waitForResponse(res => res.url().endsWith("/messages") && res.request().method() === "POST" && res.ok());
    await page.getByRole("button", { name: "ارسال", exact: true }).click();
    assert.equal((await (await replied).json()).reopened, true);
    await visibleText("Please reopen this QA ticket.");
  });

  await scenario("product draft create, edit and delete using live routes", async () => {
    await go("products");
    await visibleText(personalProduct);
    const name = "Hardening QA create product";
    const created = requireStatus(await api("/api/products", "POST", { name, publishMode: "draft", ownerWorkspaceId: workspace }), 201);
    const route = "/api/products/" + encodeURIComponent(created.slug);
    requireStatus(await api(route, "PATCH", { name: name + " edited" }), 200);
    const list = requireStatus(await api("/api/me/products?workspaceId=" + workspace), 200);
    assert.ok(list.products.some(product => product.slug === created.slug && (product.name ?? product.title) === name + " edited"));
    requireStatus(await api(route, "DELETE"), 200);
    const updated = requireStatus(await api("/api/me/products?workspaceId=" + workspace), 200);
    assert.ok(!updated.products.some(product => product.slug === created.slug));
  });

  await scenario("need create, edit and delete using live routes", async () => {
    await go("needs");
    const title = "Hardening QA create need";
    const created = requireStatus(await api("/api/needs", "POST", {
      title, summary: "Regression fixture need summary", category: "آموزش",
      description: "Representative text for a local needs regression check.", problem: "The fixture requires a safe local workflow.",
      ownerWorkspaceId: workspace,
    }), 201);
    const route = "/api/needs/" + encodeURIComponent(created.slug);
    requireStatus(await api(route, "PATCH", { title: title + " edited" }), 200);
    const list = requireStatus(await api("/api/me/needs?workspaceId=" + workspace), 200);
    assert.ok(list.needs.some(need => need.slug === created.slug && need.title === title + " edited"));
    requireStatus(await api(route, "DELETE"), 200);
    const updated = requireStatus(await api("/api/me/needs?workspaceId=" + workspace), 200);
    assert.ok(!updated.needs.some(need => need.slug === created.slug));
  });

  await scenario("campaign create, edit and delete using live routes", async () => {
    await go("campaigns");
    const title = "Hardening QA create campaign";
    const created = requireStatus(await api("/api/campaigns", "POST", {
      title, description: "Representative text for a local campaign regression check.",
      category: "ابزار دیجیتال", image: "/payment/payment-banner.webp", durationDays: 30, campaignType: "donation",
      fundingModel: "keep-what-you-raise", targetAmount: 5_000_000, allowOpenSupport: true, openSupportMinAmount: 50_000,
      acceptPlatformFee: true, ownerWorkspaceId: workspace,
    }), 201);
    const route = "/api/campaigns/" + encodeURIComponent(created.slug);
    requireStatus(await api(route, "PATCH", { title: title + " edited" }), 200);
    const list = requireStatus(await api("/api/me/campaigns?workspaceId=" + workspace), 200);
    assert.ok(list.campaigns.some(campaign => campaign.slug === created.slug && campaign.title === title + " edited"));
    requireStatus(await api(route, "DELETE"), 200);
    const updated = requireStatus(await api("/api/me/campaigns?workspaceId=" + workspace), 200);
    assert.ok(!updated.campaigns.some(campaign => campaign.slug === created.slug));
  });

  await scenario("other accounts cannot read the receipt, ticket or workspace", async () => {
    const data = requireStatus(await api("/api/me/payments"), 200);
    assert.ok(data.payments.some(payment => payment.orderCode === order));
    assert.ok(!data.payments.some(payment => payment.orderCode === "RVJ-PAY-HARDENING-BRAVO"));
    requireStatus(await api("/api/me/support/ravaajqabravo-qa-ticket"), 403);
    requireStatus(await api("/api/me/products?workspaceId=ravaajqabravoorganization"), 403);
  });

  const metrics = await cdpSession.send("Performance.getMetrics");
  result.chromiumMetrics = Object.fromEntries(metrics.metrics
    .filter(metric => ["JSHeapUsedSize", "Nodes", "TaskDuration", "ScriptDuration"].includes(metric.name))
    .map(metric => [metric.name, metric.value]));
} finally {
  const origin = result.requestWaterfall[0]?.start ?? 0;
  for (const row of result.requestWaterfall) {
    row.offsetMs = Number(((row.start - origin) * 1000).toFixed(2));
    delete row.start;
  }
  fs.writeFileSync(output + "-hardening.json", JSON.stringify(result, null, 2) + "\n");
  await context.close();
  await browser.close();
}
