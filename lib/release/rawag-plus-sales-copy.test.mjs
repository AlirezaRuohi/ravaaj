import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const page = read("app/pricing/PlusStoreClient.tsx");
const catalog = read("lib/revenue/plus-v2-addons.ts");
const explanations = read("lib/revenue/plus-v2-addon-explanations.ts");
const ids = [...catalog.slice(catalog.indexOf("export const PLUS_ADDONS:")).matchAll(/id: "([a-z-]+)", title:/g)].map(x => x[1]);

test("new copy leads with user problems and clear non-purchase CTAs", () => {
  assert.ok(page.includes("دنبال محصول مناسبی؟"));
  assert.ok(page.includes("یا می‌خواهی محصولت بهتر دیده شود؟"));
  assert.ok(page.includes("مقایسه پلن‌ها"));
  assert.ok(page.includes("دیدن {numericFa(publicAddons.length)} خدمت"));
  assert.ok(page.includes("کدام پلن بیشتر به کارت می‌آید؟"));
  assert.ok(page.includes("مبلغ کل:"));
  assert.ok(page.includes("prices.find(p => p.planKey === tier.key && p.termMonths === periodMonths)"));
  assert.ok(read("app/pricing/page.tsx").includes("prisma.plusV2Price.findMany"));
  assert.ok(read("app/pricing/page.tsx").includes("prisma.plusV2AddonPrice.findMany"));
  assert.ok(page.includes("بررسی روش‌های پرداخت و وضعیت فعال‌سازی"));
  assert.ok(page.includes("فعلاً امکان خرید وجود ندارد"));
  assert.ok(page.includes("فروش این خدمت هنوز فعال نیست."));
  assert.ok(page.includes("ثبت درخواست این خدمت (بدون پرداخت)"));
  assert.ok(!page.includes("خرید الآن"));
  assert.ok(!page.includes("تخفیف محدود"));
});
test("all three paid plan tiers preserve their real numerical quotas", () => {
  assert.ok(page.includes('key: "discover"'));
  assert.ok(page.includes('key: "growth"'));
  assert.ok(page.includes('key: "peak"'));
  for (const quota of ["۱ درخواست راهنمای انتخاب در ماه","۱ فضای کاری با ۳ عضو، شامل مالک",
      "۳ بوست هفت‌روزه برای هر خرید اشتراک","۶ کمپین در ماه تا مجموع ۲۰۰۰ ارسال"]) {
    assert.ok(page.includes(quota), "missing plan quota " + quota);
  }
});
test("all 18 services have distinct hooks, honest explanations and detailed conditions", () => {
  assert.equal(ids.length, 18);
  assert.equal(new Set(ids).size, 18);
  const summaries = [...catalog.slice(catalog.indexOf("export const PLUS_ADDONS:")).matchAll(/description: "([^"]+)", details: "([^"]+)"/g)];
  assert.equal(summaries.length, 18);
  assert.equal(new Set(summaries.map(x => x[1])).size, 18);
  for (const [i, id] of ids.entries()) {
    assert.ok(summaries[i][1].length >= 20, "short subtitle for " + id);
    assert.ok(summaries[i][2].length >= 75, "short details for " + id);
    assert.ok(explanations.includes('"' + id + '": {'), "missing full service detail for " + id);
  }
  assert.ok(explanations.includes("تضمین نمی‌شود"));
  assert.ok(explanations.includes("رضایت"));
});
