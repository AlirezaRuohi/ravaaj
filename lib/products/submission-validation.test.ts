import assert from "node:assert/strict";
import test from "node:test";
import { normalizeProductMutationFieldErrors } from "./mutation-client";
import { shouldBlockNewProductWithoutDraftChoice } from "./draft-start";
import { normalizeProductViewingUrl, validateProductSubmission, validateProductSubmissionStep } from "./submission-validation";
import { PRODUCT_PRIMARY_CATEGORIES, PRODUCT_PRIMARY_KIND_OPTIONS, isDigitalProductSubmissionKind, isProductSubmissionCategory, productSubmissionKindLabel, resolveProductSubmissionKind } from "./submission-policy";

const demoLinkIssues = (demoUrl: unknown, requirePublicationFields = true) =>
  validateProductSubmissionStep({ demoUrl }, 1, { requirePublicationFields });

test("product review requires a non-empty product viewing link", () => {
  assert.deepEqual(demoLinkIssues("").map((issue) => issue.field), ["demoUrl"]);
  assert.deepEqual(demoLinkIssues("   ").map((issue) => issue.field), ["demoUrl"]);
  assert.match(demoLinkIssues("")[0]?.message ?? "", /لینک مشاهده محصول/);
});

test("product viewing links without a scheme are accepted and normalized to HTTPS", () => {
  for (const [input, expected] of [
    ["test.com", "https://test.com"],
    ["www.test.com", "https://www.test.com"],
    ["test.com/product?tab=details", "https://test.com/product?tab=details"],
    ["https://test.com/product", "https://test.com/product"],
  ]) {
    assert.deepEqual(demoLinkIssues(input).map((issue) => issue.field), []);
    assert.equal(normalizeProductViewingUrl(input), expected);
  }
});

test("product viewing link requires a safe public HTTPS URL", () => {
  for (const unsafe of ["http://example.com/product", "localhost", "127.0.0.1", "https://localhost/private", "https://127.0.0.1/private", "javascript:alert(1)", "ftp://example.com/product", "//example.com/product", "test", "test.com@evil.example"]) {
    assert.deepEqual(demoLinkIssues(unsafe).map((issue) => issue.field), ["demoUrl"]);
  }
  assert.deepEqual(demoLinkIssues("https://example.com/product"), []);
});

test("saving a product draft does not require a product viewing link", () => {
  assert.deepEqual(demoLinkIssues("", false), []);
});

const mediaIssues = (coverImageUrl: unknown, galleryUrls: unknown, requirePublicationFields = true) =>
  validateProductSubmissionStep({ coverImageUrl, galleryUrls }, 2, { requirePublicationFields });

test("product review requires both cover and a separate gallery image", () => {
  const issues = mediaIssues("", []);
  assert.deepEqual(issues.map((issue) => issue.field), ["coverImageUrl", "galleryUrls"]);
});

test("product review rejects a missing cover even if gallery exists", () => {
  assert.deepEqual(mediaIssues("", ["https://cdn.example.com/detail.webp"]).map((issue) => issue.field), ["coverImageUrl"]);
});

test("product review rejects a gallery with only the same image as cover", () => {
  const cover = "https://cdn.example.com/cover.webp";
  assert.deepEqual(mediaIssues(cover, [cover, " "]).map((issue) => issue.field), ["galleryUrls"]);
});

test("product review accepts a cover and at least one different gallery image", () => {
  const cover = "https://cdn.example.com/cover.webp";
  assert.deepEqual(mediaIssues(cover, [cover, "https://cdn.example.com/screenshot.webp"]), []);
});

test("drafts can be saved without images", () => {
  assert.deepEqual(mediaIssues("", [], false), []);
});


test("registration offers ten primary categories accepted by server validation", () => {
  assert.equal(PRODUCT_PRIMARY_CATEGORIES.length, 10);
  assert.equal(new Set(PRODUCT_PRIMARY_CATEGORIES).size, 10);
  for (const category of PRODUCT_PRIMARY_CATEGORIES) {
    assert.equal(isProductSubmissionCategory(category), true);
    const issues = validateProductSubmissionStep({
      name: "محصول نمونه",
      kind: "website",
      category,
      tagline: "معرفی محصول",
      shortDescription: "معرفی کوتاه محصول",
      description: "توضیحات محصول",
      stage: "ایده اولیه",
    }, 0, { requirePublicationFields: true });
    assert.deepEqual(issues.map((issue) => issue.field), [], category);
  }
});

test("existing legacy categories remain valid without being shown as new main categories", () => {
  for (const legacy of ["بهره‌وری و مدیریت کسب‌وکار", "برنامه‌نویسی و ساخت محصول"]) {
    assert.equal(isProductSubmissionCategory(legacy), true);
    assert.equal(PRODUCT_PRIMARY_CATEGORIES.some((title) => title === legacy), false);
  }
  assert.equal(isProductSubmissionCategory("محصول فیزیکی"), false);
});


test("primary product type selector offers exactly the five agreed categories", () => {
  assert.deepEqual(PRODUCT_PRIMARY_KIND_OPTIONS.map((option) => option.value), ["website", "app", "automation", "agent", "bot"]);
  assert.deepEqual(PRODUCT_PRIMARY_KIND_OPTIONS.map((option) => option.label), ["وب‌سایت", "اپلیکیشن", "اتوماسیون", "ایجنت", "بات"]);
  for (const option of PRODUCT_PRIMARY_KIND_OPTIONS) {
    assert.equal(resolveProductSubmissionKind(option.value), option.value);
    assert.equal(isDigitalProductSubmissionKind(option.value), true);
    assert.equal(productSubmissionKindLabel(option.value), option.label);
    const input = {
      name: "محصول نمونه",
      kind: option.value,
      category: "برنامه‌نویسی و فناوری",
      tagline: "توضیح کوتاه",
      shortDescription: "معرفی محصول",
      description: "محصول دیجیتال",
      stage: "ایده اولیه",
    };
    assert.deepEqual(validateProductSubmissionStep(input, 0, { requirePublicationFields: true }), [], option.value);
    assert.deepEqual(validateProductSubmissionStep({ ...input, category: "" }, 0, { requirePublicationFields: true }).map((issue) => issue.field), ["category"], option.value);
  }
});


test("product optional contact fields reject malformed email and phone values", () => {
  const issues = validateProductSubmission({ email: "not-an-email", phone: "12345" });
  assert.deepEqual(issues.map((issue) => issue.field).sort(), ["email", "phone"]);
  assert.deepEqual(validateProductSubmission({ email: "hello@example.com", phone: "۰۹۱۲۳۴۵۶۷۸۹" }), []);
});

test("product free-text fields enforce maximum lengths and reject control characters", () => {
  assert.equal(validateProductSubmission({ notes: "x".repeat(1201) })[0]?.field, "notes");
  assert.equal(validateProductSubmission({ tagline: "متن\u0000نامعتبر" })[0]?.field, "tagline");
  assert.deepEqual(validateProductSubmission({ description: "توضیح\nچندخطی" }), []);
});

test("product slug and social identifiers use their own formats", () => {
  assert.equal(validateProductSubmission({ slug: "bad_slug" })[0]?.field, "slug");
  assert.deepEqual(validateProductSubmission({ slug: "فرجاد-سامانه-شریف", socialUrl: "@rawag_team" }), []);
  assert.equal(validateProductSubmission({ socialUrl: "bad handle!" })[0]?.field, "socialUrl");
});

test("product feature, audience and FAQ collections have bounded valid entries", () => {
  assert.equal(validateProductSubmission({ features: Array.from({ length: 11 }, () => "ویژگی") })[0]?.field, "features");
  assert.equal(validateProductSubmission({ suitableFor: [""] })[0]?.field, "suitableFor");
  assert.equal(validateProductSubmission({ faq: Array.from({ length: 9 }, () => ({ question: "سوال", answer: "پاسخ" })) })[0]?.field, "faq");
});

test("product video links must be public HTTPS URLs", () => {
  assert.equal(validateProductSubmission({ videoUrl: "javascript:alert(1)" })[0]?.field, "videoUrl");
  assert.deepEqual(validateProductSubmission({ videoUrl: "https://example.com/video" }), []);
});

test("scheduled product publication must be in the future", () => {
  assert.equal(validateProductSubmission({ publishMode: "scheduled", scheduledAt: "2020-01-01T10:00:00.000Z" })[0]?.field, "scheduledAt");
  assert.deepEqual(validateProductSubmission({ publishMode: "scheduled", scheduledAt: "2099-01-01T10:00:00.000Z" }), []);
});


test("server product validation errors retain separate messages for every named field", () => {
  const normalized = normalizeProductMutationFieldErrors(
    ["website", "galleryUrls"], { website: "نشانی وب‌سایت معتبر نیست." }, "اطلاعات محصول را بررسی کن.",
  );
  assert.deepEqual(normalized.fields, ["website", "galleryUrls"]);
  assert.deepEqual(normalized.fieldErrors, {
    website: "نشانی وب‌سایت معتبر نیست.", galleryUrls: "اطلاعات محصول را بررسی کن.",
  });
});

test("server field error payloads are bounded and tolerate malformed values", () => {
  const normalized = normalizeProductMutationFieldErrors(
    ["validField", 12, "invalid-field", "validField"], { otherField: "پیام مستقل", ignored: null }, "خطای عمومی",
  );
  assert.deepEqual(normalized.fields, ["validField", "otherField", "ignored"]);
  assert.deepEqual(normalized.fieldErrors, {
    validField: "خطای عمومی", otherField: "پیام مستقل", ignored: "خطای عمومی",
  });
});


test("a new product is blocked until the user explicitly chooses a new start when drafts exist", () => {
  assert.equal(shouldBlockNewProductWithoutDraftChoice({
    draftSlug: undefined, existingDraftCount: 1, draftStartConfirmed: false,
  }), true);
  assert.equal(shouldBlockNewProductWithoutDraftChoice({
    draftSlug: undefined, existingDraftCount: 3, draftStartConfirmed: undefined,
  }), true);
});

test("draft continuation and explicitly confirmed new products are not blocked", () => {
  assert.equal(shouldBlockNewProductWithoutDraftChoice({
    draftSlug: "existing-draft-slug", existingDraftCount: 3, draftStartConfirmed: false,
  }), false);
  assert.equal(shouldBlockNewProductWithoutDraftChoice({
    draftSlug: undefined, existingDraftCount: 3, draftStartConfirmed: true,
  }), false);
  assert.equal(shouldBlockNewProductWithoutDraftChoice({
    draftSlug: undefined, existingDraftCount: 0, draftStartConfirmed: false,
  }), false);
});
