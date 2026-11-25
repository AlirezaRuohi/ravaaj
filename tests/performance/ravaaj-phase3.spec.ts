import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";
import { PRODUCT_PRIMARY_CATEGORIES } from "../../lib/products/submission-policy";

const fixturePath = process.env.RAVAAJ_PHASE2_FIXTURE;
const fixture = fixturePath ? JSON.parse(readFileSync(fixturePath, "utf8")) as {
  sid: string; workspaceId: string; organizationId: string; userId: string;
  outsiderSid?: string; outsiderWorkspaceId?: string; outsiderOrganizationId?: string;
} : null;

const picture = async (name: string) => ({
  name: name + ".png", mimeType: "image/png",
  buffer: await sharp({ create: { width: 240, height: 120, channels: 3, background: {
    r: name.charCodeAt(0), g: name.charCodeAt(name.length - 1), b: name.length,
  } } }).png().toBuffer(),
});

async function signed(page: Page, baseURL: string) {
  await page.context().addCookies([{ name: "ravaj_session", value: fixture!.sid, url: baseURL }]);
}

function onlyFixture(baseURL?: string) {
  test.skip(!fixture || !baseURL?.startsWith("http://127.0.0.1:"), "Requires disposable PostgreSQL, Redis and Blob fixtures.");
}

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).first();

async function choose(page: Page, trigger: string, value?: RegExp) {
  await button(page, trigger).click();
  const options = page.getByRole("option");
  await (value ? options.filter({ hasText: value }) : options).first().click();
}

async function choosePublisher(page: Page, organization = false) {
  await button(page, /انتشار به نام/).click();
  await page.getByRole("option").filter({ hasText: organization ? "هویت مستقل" : "هویت شخصی" }).first().click();
}

async function upload(page: Page, file: Awaited<ReturnType<typeof picture>>, index = 0) {
  const response = page.waitForResponse((reply) => new URL(reply.url()).pathname === "/api/upload" && reply.request().method() === "POST");
  await page.locator('main input[type="file"][accept*="image/png"]').nth(index).setInputFiles(file);
  const reply = await response;
  expect(reply.ok(), await reply.text()).toBeTruthy();
  expect((await reply.json()).url).toMatch(/^https:\/\//);
}

test("timeout keeps navigation pending and offers a recovery link", async ({ page }) => {
  await page.goto("/");
  await page.clock.install();
  let release = () => {};
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route((url) => ["/products", "/products/"].includes(url.pathname), async (route) => {
    await pending;
    await route.continue().catch(() => {});
  });
  try {
    await page.locator('footer a[href="/products"]:visible').first().click();
    await page.clock.fastForward(12_500);
    await expect(page.locator("[data-navigation-progress]")).toBeVisible();
    const retry = page.locator("[data-navigation-delay]").getByRole("link", { name: "تلاش دوباره" });
    await expect(retry).toHaveAttribute("href", "/products");
  } finally { release(); }
});

test("need UI validates, uploads cover and reuses its receipt after a lost response", async ({ page, baseURL }) => {
  onlyFixture(baseURL);
  test.setTimeout(75_000);
  await signed(page, baseURL!);
  const title = "نیاز آزمایشی فاز سوم " + randomUUID().slice(0, 6);
  await page.goto("/me?view=need-submit");
  await choosePublisher(page, true);
  await expect(button(page, "ادامه")).toBeDisabled();
  await page.getByPlaceholder("مثلاً ابزار ساده مدیریت سفارش‌های اینستاگرام").fill(title);
  await choose(page, "انتخاب دسته‌بندی");
  await page.getByPlaceholder("در یک یا دو جمله بگو این نیاز برای چه کسی و چه کاری است.").fill("یک نرم‌افزار برای هماهنگی سفارش‌های روزانهٔ فروشگاه به شکل منظم");
  await button(page, "ادامه").click();
  await page.getByPlaceholder("مشکل دقیق چیست و چه نتیجه نامطلوبی ایجاد می‌کند؟").fill("درخواست‌ها را دستی ثبت می‌کنیم و پیدا کردن سفارش قبلی کار دشواری است.");
  await page.getByPlaceholder(/بگو این مسئله کجا/).fill("در فروشگاه کوچک هر روز این مشکل رخ می‌دهد و پیگیری همهٔ سفارش‌ها زمان زیادی می‌گیرد.");
  await button(page, "ادامه").click();
  await button(page, "ادامه").click();
  await upload(page, await picture("need-cover"));
  await page.locator("main input[type=checkbox]:visible").last().check();
  const submit = button(page, "ارسال برای بررسی");
  const headers: string[] = [];
  const payloads: Array<Record<string, unknown>> = [];
  let slug = "";
  await page.route("**/api/needs", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    headers.push(route.request().headers()["idempotency-key"]);
    payloads.push(route.request().postDataJSON());
    if (headers.length !== 1) return route.continue();
    const response = await route.fetch();
    expect(response.status(), await response.text()).toBe(201);
    slug = (await response.json()).slug;
    await route.abort("connectionreset");
  });
  await submit.dblclick();
  await expect(submit).toBeEnabled();
  expect(headers).toHaveLength(1);
  await expect(button(page, "تغییر کاور")).toBeVisible();
  await submit.click();
  await expect(page.getByText(/نیاز برای بررسی ارسال شد/).first()).toBeVisible();
  expect(slug).toBeTruthy();
  expect(headers).toHaveLength(2);
  expect(headers[1]).toBe(headers[0]);
  expect(payloads[1]).toEqual(payloads[0]);
  expect(payloads[0]?.title).toBe(title);
});

test("product UI uploads two media items, saves a draft and submits the same product", async ({ page, baseURL }) => {
  onlyFixture(baseURL);
  test.setTimeout(75_000);
  await signed(page, baseURL!);
  const title = "محصول آزمایشی فاز سوم " + randomUUID().slice(0, 6);
  await page.goto("/me?view=product-submit");
  await choosePublisher(page);
  await page.locator('[data-product-field="name"]').fill(title);
  await choose(page, "انتخاب دسته اصلی محصول", /وب‌سایت/);
  await choose(page, "انتخاب حوزه کاربرد", new RegExp(PRODUCT_PRIMARY_CATEGORIES[0]));
  await page.locator('[data-product-field="tagline"]').fill("این محصول کار مدیریت سفارش‌ها را ساده می‌کند");
  await page.locator('[data-product-field="description"]').fill("نرم‌افزار آزمایشی ثبت سفارش، دسته‌بندی، و مدیریت سفارش‌های روزانه مناسب تیم‌های کوچک است.");
  await button(page, /در حال ساخت|آماده عرضه/).click();
  await button(page, "ادامه").click();
  await page.locator('[data-product-field="demoUrl"]').fill("https://example.com/product");
  await button(page, "ادامه").click();
  await upload(page, await picture("product-cover"), 1);
  await upload(page, await picture("product-gallery"), 2);
  await button(page, "ادامه").click();
  const draftResponse = page.waitForResponse("**/api/products");
  await page.getByRole("button", { name: "ذخیره پیش‌نویس", exact: true }).last().click();
  const draft = await draftResponse;
  expect(draft.status(), await draft.text()).toBe(201);
  const draftSlug = (await draft.json()).slug;
  expect(draftSlug).toBeTruthy();
  await page.locator('[data-product-field="acceptedTerms"]').check();
  const sent = page.waitForResponse("**/api/products");
  await page.getByRole("button", { name: "ارسال برای بررسی", exact: true }).last().dblclick();
  const publication = await sent;
  expect(publication.status(), await publication.text()).toBe(200);
  expect((await publication.json()).slug).toBe(draftSlug);
  await expect(page.getByRole("heading", { name: "محصول با موفقیت ثبت شد" })).toBeVisible();
});

test("campaign UI validates financial terms, publishes linked media and edits the result", async ({ page, baseURL }) => {
  onlyFixture(baseURL);
  test.setTimeout(75_000);
  await signed(page, baseURL!);
  const title = "همراهی آزمایشی فاز سوم " + randomUUID().slice(0, 6);
  await page.goto("/me?view=hamrahi-submit");
  await choosePublisher(page);
  await page.getByPlaceholder(/پنل مدیریت سفارش فروشگاه/).fill(title);
  await choose(page, "دسته‌بندی را انتخاب کن");
  await upload(page, await picture("campaign-cover"));
  await button(page, "ادامه").click();
  await page.getByPlaceholder("۵۰۰۰۰۰۰۰").fill("10000000");
  await choose(page, "بدون محصول متصل", /محصول نمونه/);
  await page.getByRole("checkbox", { name: /اجازه همراهی بدون دریافت هدیه/ }).check();
  await page.getByPlaceholder("۵۰۰۰۰", { exact: true }).fill("10000");
  await button(page, "ادامه").click();
  await page.getByPlaceholder(/چه چیزی می‌خواهی بسازی/).fill("برای ساخت ابزار پیگیری سفارش‌ها از همراهان کمک می‌گیریم و نتیجه را در دسترس فروشگاه‌ها قرار می‌دهیم.");
  await expect(page.getByText(/حساب تسویه/).first()).toBeVisible();
  await button(page, "ادامه").click();
  await page.locator("main input[type=checkbox]:visible").last().check();
  const saved = page.waitForResponse("**/api/campaigns");
  await button(page, "ارسال برای بررسی").dblclick();
  const created = await saved;
  expect(created.status(), await created.text()).toBe(201);
  const slug = (await created.json()).slug;
  await expect(page.getByRole("heading", { name: "درخواست همراهی ارسال شد" })).toBeVisible();
  await page.goto("/me?view=hamrahi-submit&edit=" + encodeURIComponent(slug));
  await expect(page.getByPlaceholder(/پنل مدیریت سفارش فروشگاه/)).toHaveValue(title);
  await page.getByPlaceholder("یک خط کوتاه برای زیر عنوان").fill("توضیح تکمیلی ویرایش آزمایشی");
  for (let step = 0; step < 3; step++) await button(page, "ادامه").click();
  await page.locator("main input[type=checkbox]:visible").last().check();
  const savedEdit = page.waitForResponse((reply) => reply.request().method() === "PATCH" && reply.url().includes("/api/campaigns/"));
  await button(page, "ذخیره تغییرات").click();
  expect((await savedEdit).ok()).toBeTruthy();
});

test("service UI books an actual slot, uploads a private attachment and supports an unscheduled request", async ({ page, baseURL }) => {
  onlyFixture(baseURL);
  test.setTimeout(75_000);
  await page.goto("/services");
  async function fill() {
    await button(page, "ثبت درخواست").click();
    await page.locator("#service-name").fill("بازبینی آزمایشی فاز سوم");
    await page.locator("#service-contact").fill("fixture-service@example.test");
    await page.locator("#service-description").fill("درخواست تست مشاوره در محیط ایزوله با ثبت و تحویل معتبر");
    return page.getByRole("dialog", { name: "ثبت درخواست خدمات" });
  }
  const dialog = await fill();
  await page.locator("#service-category").click();
  await page.locator("#service-category-options [role=option]").first().click();
  await dialog.locator("input[type=file]").setInputFiles(await picture("service-attachment"));
  const openCalendar = button(page, "انتخاب زمان مناسب تماس");
  await openCalendar.click();
  const calendar = page.getByRole("dialog", { name: "انتخاب زمان تماس" });
  await calendar.getByRole("button", { name: "بستن انتخاب زمان" }).click();
  await expect(calendar).toBeHidden();
  await openCalendar.click();
  const available = page.getByRole("group", { name: "ساعت‌های پیشنهادی تماس" }).getByRole("button").first();
  await available.click();
  await button(page, "تأیید زمان").click();
  const scheduled = page.waitForResponse("**/api/services/requests");
  await dialog.getByRole("button", { name: "ثبت درخواست", exact:true }).dblclick();
  const registered = await scheduled;
  expect(registered.status(), await registered.text()).toBe(201);
  const { trackingId } = await registered.json();
  await expect(dialog.getByText(trackingId)).toBeVisible();
  const db = new PrismaClient();
  try {
    const savedRequest = await db.serviceRequest.findUniqueOrThrow({ where: { id: trackingId } });
    expect(savedRequest.preferredStartsAt).not.toBeNull();
    expect(savedRequest.attachmentPath).toContain("service-attachments/");
    expect(await db.serviceConsultationSlot.count({ where: { requestId: trackingId } })).toBe(1);
  } finally { await db.$disconnect(); }
  await dialog.getByRole("button", { name: "بستن فرم" }).click();
  await expect(dialog).toBeHidden();
  const second = await fill();
  const unscheduled = page.waitForResponse("**/api/services/requests");
  await second.getByRole("button", { name: "ثبت درخواست", exact:true }).click();
  const later = await unscheduled;
  expect(later.status(), await later.text()).toBe(201);
  await expect(second.getByText((await later.json()).trackingId)).toBeVisible();
});

test("a new receipt is scoped to workspace and cannot replay a changed submission", async ({ request, baseURL }) => {
  onlyFixture(baseURL);
  const key = randomUUID();
  const headers = { Cookie: `ravaj_session=${fixture!.sid}`, "Idempotency-Key": key };
  const product = { ownerWorkspaceId: fixture!.workspaceId, name: "پیش‌نویس آزمایشی رسید " + randomUUID().slice(0, 6), publishMode: "draft" };
  const first = await request.post("/api/products", { headers, data: product });
  expect(first.status(), await first.text()).toBe(201);
  const changed = await request.post("/api/products", { headers, data: {...product, name: product.name+" ویرایش"} });
  expect(changed.status()).toBe(409);
  const otherWorkspace = await request.post("/api/products", { headers, data: {...product, ownerWorkspaceId:fixture!.organizationId} });
  expect(otherWorkspace.status(), await otherWorkspace.text()).toBe(201);
  expect((await first.json()).slug).not.toBe((await otherWorkspace.json()).slug);
  const next = await request.post("/api/products", { headers: {...headers, "Idempotency-Key":randomUUID()}, data: product });
  expect(next.status()).toBe(201);
});

test("another user cannot replay a receipt or read the previous product slug", async ({ request, baseURL }) => {
  onlyFixture(baseURL);
  test.skip(!fixture?.outsiderSid || !fixture.outsiderWorkspaceId, "Requires an independent authenticated test user.");
  const key = randomUUID();
  const payload = { ownerWorkspaceId: fixture!.workspaceId, name: "محصول خصوصی آزمایشی " + randomUUID().slice(0, 6), publishMode: "draft" };
  const first = await request.post("/api/products", { headers: { Cookie: `ravaj_session=${fixture!.sid}`, "Idempotency-Key": key }, data: payload });
  expect(first.status()).toBe(201);
  const slug = (await first.json()).slug;
  const headers = { Cookie: `ravaj_session=${fixture!.outsiderSid}`, "Idempotency-Key": key };
  const denied = await request.post("/api/products", { headers, data: payload });
  expect(denied.status()).toBe(403);
  expect(await denied.text()).not.toContain(slug);
  const own = await request.post("/api/products", { headers, data: { ...payload, ownerWorkspaceId: fixture!.outsiderWorkspaceId } });
  expect(own.status()).toBe(201);
  expect((await own.json()).slug).not.toBe(slug);
});

test("different requests cannot book the same service interval concurrently", async ({ request, baseURL }) => {
  onlyFixture(baseURL);
  const listing = await request.get("/api/services/slots");
  expect(listing.status()).toBe(200);
  const { slots } = await listing.json();
  expect(slots.length).toBeGreaterThan(0);
  const multipart = {
    serviceId: "other", name: "رزرو آزمایشی", contact: "parallel@example.test",
    description: "تست رزرو همزمان یک بازه در دیتابیس ایزوله", slotId: slots[0].id,
  };
  const send = () => request.post("/api/services/requests", { headers: { "Idempotency-Key": randomUUID() }, multipart });
  const pair = await Promise.all([send(), send()]);
  expect(pair.map((response) => response.status()).sort()).toEqual([201, 409]);
});

test("updating an existing draft records a receipt and rejects workspace crossover", async ({ request, baseURL }) => {
  onlyFixture(baseURL);
  test.skip(!fixture?.outsiderSid || !fixture.outsiderWorkspaceId || !fixture.outsiderOrganizationId, "Requires a separate rate-limit identity with two workspaces.");
  const cookie = { Cookie: `ravaj_session=${fixture!.outsiderSid}` };
  const product = { ownerWorkspaceId: fixture!.outsiderWorkspaceId, name: "رسید تغییر محصول " + randomUUID().slice(0, 6), publishMode: "draft" };
  const created = await request.post("/api/products", { headers: cookie, data: product });
  expect(created.status()).toBe(201);
  const { slug: draftSlug } = await created.json();
  const headers = {...cookie, "Idempotency-Key":randomUUID()};
  const change = {...product, draftSlug, name: product.name + " اصلاح شده"};
  const pair = await Promise.all([request.post("/api/products", { headers, data: change }), request.post("/api/products", { headers, data: change })]);
  expect(pair.map((response) => response.status())).toEqual([200,200]);
  expect((await pair[1].json()).slug).toBe(draftSlug);
  const conflict = await request.post("/api/products", { headers, data: {...change, name: product.name+" بدنهٔ دیگر"} });
  expect(conflict.status()).toBe(409);
  const switchedToCreate = await request.post("/api/products", { headers, data: product });
  expect(switchedToCreate.status()).toBe(409);
  const crossed = await request.post("/api/products", { headers, data: {...change, ownerWorkspaceId:fixture!.outsiderOrganizationId} });
  expect(crossed.status()).toBe(403);
});
