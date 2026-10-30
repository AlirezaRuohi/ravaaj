import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

function load(path, exports, dependencies = {}) {
  const code = stripTypeScriptTypes(read(path), { mode: "transform" })
    .replace(/^import[\s\S]*?from "[^"\n]+";\r?\n/gm, "")
    .replace(/^export /gm, "");
  return runInNewContext(`${code}\n;({ ${exports.join(", ")} });`, {
    URL,
    ...dependencies,
  });
}

const {
  PRODUCT_MAX_TAGS,
  isDigitalProductSubmissionKind,
  isProductSubmissionCategory,
  isProductSubmissionKind,
  isProductSubmissionStage,
  resolveProductSubmissionKind,
} = load(
  "lib/products/submission-policy.ts",
  [
    "PRODUCT_MAX_TAGS",
    "isDigitalProductSubmissionKind",
    "isProductSubmissionCategory",
    "isProductSubmissionKind",
    "isProductSubmissionStage",
    "resolveProductSubmissionKind",
  ],
);
const {
  isValidEmailAddress,
  isValidIranianPhone,
  isValidPublicHttpUrl,
  isValidSlug,
  isValidTextInput,
} = load(
  "lib/validation/input-validation.ts",
  ["isValidEmailAddress", "isValidIranianPhone", "isValidPublicHttpUrl", "isValidSlug", "isValidTextInput"],
);
const {
  isSafeProductExternalUrl,
  isValidProductContactEmail,
  validateProductSubmission,
} = load(
  "lib/products/submission-validation.ts",
  ["isSafeProductExternalUrl", "isValidProductContactEmail", "validateProductSubmission"],
  {
    PRODUCT_MAX_TAGS,
    isDigitalProductSubmissionKind,
    isProductSubmissionCategory,
    isProductSubmissionKind,
    isProductSubmissionStage,
    resolveProductSubmissionKind,
    isValidEmailAddress,
    isValidIranianPhone,
    isValidPublicHttpUrl,
    isValidSlug,
    isValidTextInput,
  },
);
const { canStartNeedFinalSubmission } = load(
  "lib/needs/submission-policy.ts",
  ["canStartNeedFinalSubmission"],
);
const {
  normalizeProductDiscoveryKind,
  resolveProductDiscoveryKind,
} = load(
  "lib/products/presentation.ts",
  ["normalizeProductDiscoveryKind", "resolveProductDiscoveryKind"],
);

test("need submission starts only from the explicit final action and never while a request is in flight", () => {
  assert.equal(canStartNeedFinalSubmission({ step: 2, finalStep: 3, submitIntent: "final", inFlight: false }), false);
  assert.equal(canStartNeedFinalSubmission({ step: 3, finalStep: 3, submitIntent: null, inFlight: false }), false);
  assert.equal(canStartNeedFinalSubmission({ step: 3, finalStep: 3, submitIntent: "final", inFlight: true }), false);
  assert.equal(canStartNeedFinalSubmission({ step: 3, finalStep: 3, submitIntent: "final", inFlight: false }), true);
});

test("product external URL policy rejects relative, credentialed and unsafe schemes", () => {
  assert.equal(isSafeProductExternalUrl("/products/missing"), false);
  assert.equal(isSafeProductExternalUrl("https://user:pass@example.com/path"), false);
  assert.equal(isSafeProductExternalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeProductExternalUrl("http://example.com"), false);
  assert.equal(isSafeProductExternalUrl("https://example.com/path?q=1"), true);
});

test("product publication validation rejects malformed email and missing current consent", () => {
  assert.equal(isValidProductContactEmail("broken@"), false);
  const issues = validateProductSubmission({
    name: "محصول",
    kind: "website",
    category: "بهره‌وری و مدیریت کسب‌وکار",
    tags: ["اتوماسیون"],
    tagline: "شعار",
    shortDescription: "خلاصه",
    description: "معرفی",
    stage: "آماده عرضه",
    publishMode: "review",
    acceptedTerms: false,
    email: "broken@",
  }, { requirePublicationFields: true });
  assert.ok(issues.some((issue) => issue.field === "email"));
  assert.ok(issues.some((issue) => issue.field === "acceptedTerms"));
});

test("legacy physical category wins over a stale website kind across public presentation", () => {
  assert.equal(normalizeProductDiscoveryKind("website"), "website");
  assert.equal(resolveProductDiscoveryKind("website", "محصول فیزیکی"), "physical");
  assert.equal(resolveProductDiscoveryKind("hardware", ""), "hardware");
  assert.equal(resolveProductDiscoveryKind("mystery", "نامشخص"), "unknown");
});


test("product taxonomy separates offer kind, application category and tag quota", () => {
  assert.equal(resolveProductSubmissionKind("website"), "website");
  assert.equal(resolveProductSubmissionKind("", "محصول فیزیکی"), "physical");
  assert.equal(isProductSubmissionCategory("بهره‌وری و مدیریت کسب‌وکار"), true);
  assert.equal(isProductSubmissionCategory("وب‌سایت و SaaS"), false);

  const tooManyTags = validateProductSubmission({
    name: "محصول",
    kind: "website",
    category: "بهره‌وری و مدیریت کسب‌وکار",
    tags: ["یک", "دو", "سه", "چهار"],
    tagline: "شعار",
    shortDescription: "خلاصه",
    description: "معرفی",
    stage: "آماده عرضه",
    publishMode: "review",
    acceptedTerms: true,
  }, { requirePublicationFields: true });
  assert.ok(tooManyTags.some((issue) => issue.field === "tags"));

  const physicalWithoutApplicationCategory = validateProductSubmission({
    name: "محصول فیزیکی",
    kind: "physical",
    category: "",
    tags: [],
    tagline: "شعار",
    shortDescription: "خلاصه",
    description: "معرفی",
    stage: "آماده عرضه",
    publishMode: "review",
    acceptedTerms: true,
  }, { requirePublicationFields: true });
  assert.equal(physicalWithoutApplicationCategory.some((issue) => issue.field === "category"), false);
});
