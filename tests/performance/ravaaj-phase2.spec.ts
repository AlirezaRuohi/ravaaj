import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PRODUCT_PRIMARY_CATEGORIES } from "../../lib/products/submission-policy";

const fixturePath = process.env.RAVAAJ_PHASE2_FIXTURE;
const fixture = fixturePath ? JSON.parse(readFileSync(fixturePath, "utf8")) as {
  sid: string;
  workspaceId: string;
  organizationId: string;
} : null;

async function signedIn(page: Page, baseURL: string) {
  await page.context().addCookies([{ name: "ravaj_session", value: fixture!.sid, url: baseURL }]);
}

function publicLink(page: Page, href: string) {
  return page.locator(`a[href="${href}"]:visible`).first();
}

test("slow navigation has prompt feedback and clears it on arrival", async ({ page }) => {
  let allow: () => void = () => {};
  const pending = new Promise<void>((resolve) => { allow = resolve; });
  await page.route((url) => url.pathname === "/products", async (route) => {
    await pending;
    await route.continue();
  });
  await page.goto("/");
  await publicLink(page, "/products").click({ noWaitAfter: true });
  try {
    await expect(page.locator("[data-navigation-progress]")).toBeVisible({ timeout: 1500 });
    await expect(page.locator('[data-navigation-placeholder] [data-route-loading="list"]')).toBeVisible();
  } finally {
    allow();
  }
  await expect(page).toHaveURL(/\/products(?:\?|$)/);
  await expect(page.locator("[data-navigation-progress], [data-navigation-placeholder], [data-route-loading]")).toHaveCount(0);
});

test("public navigation preserves history and refresh under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/services/design");
  await publicLink(page, "/services").click();
  await expect(page).toHaveURL(/\/services$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/services\/design$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/services$/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("[data-navigation-progress], [data-route-loading]")).toHaveCount(0);
});

async function openServiceForm(page: Page) {
  await page.goto("/services");
  await page.getByRole("button", { name: "ثبت درخواست", exact: true }).first().click();
  await expect(page.getByRole("dialog", { name: "ثبت درخواست خدمات" })).toBeVisible();
}

test("the calendar is loaded on demand and can retry a slots API error", async ({ page }) => {
  let calls = 0;
  let subsequentDayCalls = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/services/slots" && url.searchParams.has("day")) subsequentDayCalls++;
  });
  await page.route("**/api/services/slots", (route) => {
    calls++;
    return calls === 1 ? route.fulfill({ status: 503, json: { code: "SERVICE_SCHEMA_NOT_READY" } }) : route.continue();
  });
  await openServiceForm(page);
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "انتخاب زمان مناسب تماس" }).click();
  await expect(page.getByText("دریافت زمان‌های آزاد فعلاً ممکن نیست.")).toBeVisible();
  await expect(page.locator('[data-route-loading="calendar"]')).toHaveCount(0);
  await page.getByRole("button", { name: "دریافت دوباره زمان‌ها" }).click();
  await expect(page.getByLabel("تقویم شمسی برای انتخاب زمان تماس")).toBeVisible();
  await expect(page.getByRole("button", { name: "ماه بعد" })).toBeVisible();
  await expect(page.getByRole("group", { name: "ساعت‌های پیشنهادی تماس" })).toBeVisible();
  expect(calls).toBe(2);
  expect(subsequentDayCalls).toBe(0);
  await page.getByRole("button", { name: "بستن انتخاب زمان" }).click();
  await expect(page.getByRole("dialog", { name: "ثبت درخواست خدمات" })).toBeVisible();
});

test("a service submission can lose its response and replay the same tracking ID", async ({ page, baseURL }) => {
  test.skip(!fixture || !baseURL?.startsWith("http://127.0.0.1:"), "Requires a disposable local database.");
  let committed = "";
  const keys: string[] = [];
  await page.route("**/api/services/requests", async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length > 1) return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    committed = (await response.json()).trackingId;
    await route.abort("connectionreset");
  });
  await openServiceForm(page);
  await page.locator("#service-name").fill("آزمون عملکرد رواج");
  await page.locator("#service-contact").fill("test@example.test");
  await page.locator("#service-description").fill("درخواست آزمایشی برای سنجش تلاش مجدد پس از قطع ارتباط");
  const submit = page.getByRole("dialog", { name: "ثبت درخواست خدمات" }).getByRole("button", { name: "ثبت درخواست", exact: true });
  await submit.click();
  await expect.poll(() => committed).toMatch(/^SV-/);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByText(committed, { exact: false })).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toEqual(keys[1]);
});

test("dashboard form switches use one identity request and defer campaign dependencies", async ({ page, baseURL }) => {
  test.skip(!fixture || !baseURL, "Requires a local authenticated fixture.");
  await signedIn(page, baseURL!);
  const seen: string[] = [];
  page.on("request", (request) => seen.push(new URL(request.url()).pathname));
  await page.goto("/me?view=hamrahi-submit");
  await expect(page.getByText("انتشار به نام", { exact: true }).first()).toBeVisible();
  const menu = page.getByRole("button", { name: /انتشار به نام/ }).first();
  await menu.click();
  const organization = page.getByRole("option").filter({ hasText: "هویت مستقل" }).first();
  await organization.click();
  await menu.click();
  await expect(organization).toHaveAttribute("aria-selected", "true");
  await menu.click();
  await expect.poll(() => seen.filter((value) => value === "/api/me/workspaces").length).toBe(1);
  for (const path of ["/api/me/products", "/api/me/needs", "/api/me/settlement-account", "/api/campaign-platform"]) {
    expect(seen).not.toContain(path);
  }
});

test("dashboard links preserve query and Back and Forward without a document reload", async ({ page, baseURL }) => {
  test.skip(!fixture || !baseURL, "Requires a local authenticated fixture.");
  await signedIn(page, baseURL!);
  await page.goto("/me?view=products");
  await page.evaluate(() => { document.body.dataset.phase2Document = "original"; });
  const register = page.getByRole("button", { name: "ثبت محصول جدید", exact: true }).first();
  await register.click();
  await expect(page).toHaveURL(/view=product-submit/);
  await expect(page.locator("body")).toHaveAttribute("data-phase2-document", "original");
  await page.goBack();
  await expect(page).toHaveURL(/view=products/);
  await page.goForward();
  await expect(page).toHaveURL(/view=product-submit/);
  await page.reload();
  await expect(page).toHaveURL(/view=product-submit/);
  await expect(page.locator("body")).not.toHaveAttribute("data-phase2-document", "original");
});

async function postTwice(request: APIRequestContext, endpoint: string, payload: Record<string, unknown>) {
  const headers = { Cookie: `ravaj_session=${fixture!.sid}`, "Idempotency-Key": randomUUID() };
  const start = Date.now();
  const [a, b] = await Promise.all([
    request.post(endpoint, { data: payload, headers }),
    request.post(endpoint, { data: payload, headers }),
  ]);
  const pair = [a.status(), b.status()].sort();
  expect(pair, JSON.stringify([await a.json(), await b.json()])).toEqual([200, 201]);
  const results = [await a.json(), await b.json()];
  expect(results[0].slug).toBe(results[1].slug);
  expect(results[0].slug).toBeTruthy();
  console.log(JSON.stringify({ endpoint, concurrentPairMs: Date.now() - start, statuses: pair }));
}

test("simultaneous final product submissions create one receipt", async ({ request, baseURL }) => {
  test.skip(!fixture || !baseURL?.startsWith("http://127.0.0.1:"), "Requires a disposable local database.");
  await postTwice(request, "/api/products", {
    ownerWorkspaceId: fixture!.workspaceId, name: "محصول آزمایشی نهایی",
    tagline: "ابزار کاربردی آزمایش", shortDescription: "توضیح کوتاه برای محصول در آزمون عملکرد",
    description: "یک توضیح کامل برای محصول آزمایشی و ثبت نهایی آن در محیط ایزوله",
    stage: "آماده عرضه", kind: "website", category: PRODUCT_PRIMARY_CATEGORIES[0],
    demoUrl: "https://example.com/product", coverImageUrl: "https://phase2-fixture.public.blob.vercel-storage.com/phase2-cover.webp",
    galleryUrls: ["https://phase2-fixture.public.blob.vercel-storage.com/phase2-gallery.webp"], tags: [], publishMode: "review", acceptedTerms: true,
  });
});

test("simultaneous final need submissions create one receipt", async ({ request, baseURL }) => {
  test.skip(!fixture || !baseURL?.startsWith("http://127.0.0.1:"), "Requires a disposable local database.");
  await postTwice(request, "/api/needs", {
    ownerWorkspaceId: fixture!.workspaceId, title: "نیاز آزمایشی برای ابزار مدیریت سفارش",
    summary: "یک توضیح کوتاه و روشن درباره نیاز", category: "ابزار دیجیتال",
    problem: "ثبت و پیگیری سفارش‌ها به شکل دستی زمان‌بر و خطاپذیر است.",
    description: "این مسئله در کسب‌وکارهای کوچک به صورت روزانه رخ می‌دهد و باعث تأخیر و خطای انسانی می‌شود.",
    contentKind: "need",
  });
});

test("simultaneous final campaign submissions create one receipt", async ({ request, baseURL }) => {
  test.skip(!fixture || !baseURL?.startsWith("http://127.0.0.1:"), "Requires a disposable local database.");
  await postTwice(request, "/api/campaigns", {
    ownerWorkspaceId: fixture!.workspaceId, title: "همراهی آزمایشی برای ساخت ابزار مدیریت سفارش",
    description: "این همراهی برای ساخت و عرضه یک ابزار کاربردی با مشارکت کاربران طراحی شده است.",
    category: "ابزار دیجیتال", stage: "prototype", campaignType: "pre-access",
    fundingModel: "keep-what-you-raise", durationDays: 30, targetAmount: 10_000,
    rewards: [{ title: "دسترسی زودهنگام", amount: 10_000, kind: "access", deliveryDaysAfterEnd: 14 }],
    image: "/images/hamrahi/hero-banner.webp", acceptPlatformFee: true,
  });
});

test("financial summary enforces membership and is never cached", async ({ request, baseURL }) => {
  test.skip(!fixture || !baseURL, "Requires a local authenticated fixture.");
  const headers = { Cookie: `ravaj_session=${fixture!.sid}` };
  const result = await request.get(`/api/me/settlement-account?workspaceId=${fixture!.organizationId}`, { headers });
  expect(result.status()).toBe(200);
  expect(result.headers()["cache-control"]).toContain("no-store");
  const body = await result.json();
  expect(body.workspaceId).toBe(fixture!.organizationId);
  expect(body).not.toHaveProperty("iban");
  const forbidden = await request.get("/api/me/settlement-account?workspaceId=unknown-phase2", { headers });
  expect(forbidden.status()).toBe(403);
});

test("missing public slugs keep their HTTP 404 before loading can stream", async ({ request }) => {
  for (const route of ["products", "needs", "hamrahi", "services"]) {
    const response = await request.get(`/${route}/phase2-missing-slug`);
    expect(response.status(), route).toBe(404);
  }
});

test("registration from the home footer uses the App Router", async ({ page, baseURL }) => {
  test.skip(!fixture || !baseURL, "Requires a local authenticated fixture.");
  await signedIn(page, baseURL!);
  await page.goto("/");
  await page.evaluate(() => { document.body.dataset.phase2Document = "home"; });
  const register = page.locator("footer").getByRole("link", { name: "ثبت محصول", exact: true }).last();
  await register.click();
  await expect(page).toHaveURL(/\/me\?view=product-submit/);
  await expect(page.locator("body")).toHaveAttribute("data-phase2-document", "home");
});
