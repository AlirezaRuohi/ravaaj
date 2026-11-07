import assert from "node:assert/strict";
import test from "node:test";
import { metadataSeoNoIndex, productContentChecklist, publicProductIndexingDecision } from "./product-content-quality";
import { resolveProductDiscoveryKind } from "../products/presentation";

const completeDigital = {
  name: "محصول واقعی",
  kind: "ai",
  category: "ابزار دیجیتال",
  tagline: "این ابزار به تیم‌ها امکان تحلیل و ثبت بازخورد کاربران واقعی را می‌دهد.",
  description: "یک راهکار عملی برای مدیریت فرایند معرفی محصول، جمع‌آوری نیاز مشتریان و دریافت بازخورد قابل استفاده در تصمیم‌گیری.",
};

test("valid real digital products remain indexable including AI, plugin, API and MVP kinds", () => {
  for (const kind of ["ai", "plugin", "api", "mvp"]) {
    assert.equal(resolveProductDiscoveryKind(kind), "digital");
    assert.deepEqual(publicProductIndexingDecision({ ...completeDigital, kind }).reasons, [], kind);
  }
});

test("labelled synthetic samples and opt-outs stay readable but noindex and excluded from sitemap", () => {
  for (const name of ["کوییز آف ترونز — نمونه آزمایشی", "Promptly AI - نمونه تستی", "Example demo fixture"]) {
    const decision = publicProductIndexingDecision({ ...completeDigital, name });
    assert.equal(decision.indexable, false, name);
    assert.ok(decision.reasons.includes("explicit-test-fixture"));
  }
  assert.deepEqual(publicProductIndexingDecision({ ...completeDigital, seoNoIndex: true }).reasons, ["explicit-opt-out"]);
  assert.equal(metadataSeoNoIndex({ seoNoIndex: true }), true);
  assert.equal(metadataSeoNoIndex({ seoNoIndex: "true" }), false);
  assert.equal(metadataSeoNoIndex(null), false);
});

test("a useful beta product is not mislabeled as a fixture", () => {
  assert.equal(publicProductIndexingDecision({ ...completeDigital, name: "ابزار آزمایشی", kind: "app" }).indexable, true);
  assert.equal(publicProductIndexingDecision({ ...completeDigital, name: "نسخه بتای محصول" }).indexable, true);
});

test("near-empty descriptions and physical kinds are blocked regardless of optional checklist", () => {
  const thin = publicProductIndexingDecision({ ...completeDigital, tagline: "کوتاه", description: "" });
  assert.equal(thin.indexable, false);
  assert.ok(thin.reasons.includes("thin-description"));
  const physical = publicProductIndexingDecision({ ...completeDigital, kind: "physical", category: "محصول فیزیکی" });
  assert.equal(physical.indexable, false);
});

test("optional editorial checks are advisory and do not fabricate pricing, evidence, or creator identity", () => {
  const draft = productContentChecklist(completeDigital);
  assert.equal(draft.checks.find((x) => x.id === "summary")?.complete, true);
  for (const key of ["price", "access", "limitations", "evidence", "creator", "updated"]) {
    assert.equal(draft.checks.find((x) => x.id === key)?.complete, false, key);
  }
  const improved = productContentChecklist({
    ...completeDigital,
    problem: "بازخورد پراکنده",
    solution: "جمع‌آوری و دسته‌بندی بازخورد",
    suitableFor: ["تیم‌های نرم‌افزاری"],
    features: ["ثبت بازخورد"],
    creator: { name: "تیم سازنده" },
    lastUpdate: "۱۴۰۵/۸/۱۶",
    productInfo: [
      { label: "مدل دسترسی", value: "اشتراکی" },
      { label: "قیمت", value: "به‌صورت توافقی" },
      { label: "محدودیت‌ها", value: "آزمایشی" },
      { label: "مستندات", value: "مستندات عمومی سازنده" },
    ],
  });
  assert.equal(improved.complete, improved.total);
});
