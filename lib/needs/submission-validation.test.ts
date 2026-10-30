import assert from "node:assert/strict";
import test from "node:test";
import { validateNeedSubmission } from "./submission-validation";

const validNeed = {
  title: "نیاز به ابزار مدیریت سفارش",
  summary: "یک توضیح کوتاه و روشن درباره نیاز",
  category: "ابزار دیجیتال",
  problem: "ثبت و پیگیری سفارش‌ها به شکل دستی زمان‌بر و خطاپذیر است.",
  description: "این مسئله در کسب‌وکارهای کوچک به صورت روزانه رخ می‌دهد و باعث تأخیر و خطای انسانی می‌شود.",
  contentKind: "need",
};

test("accepts a valid need submission", () => {
  assert.deepEqual(validateNeedSubmission(validNeed, { requireBase: true }), []);
});

test("requires an idea to include a sufficiently detailed solution", () => {
  const issue = validateNeedSubmission({
    ...validNeed,
    contentKind: "idea",
    solution: "راه‌حل کوتاه",
  }, { requireBase: true, contentKind: "idea" });
  assert.equal(issue[0]?.field, "solution");
});

test("rejects oversized text, malformed slugs and invalid control characters", () => {
  assert.equal(validateNeedSubmission({ title: "x".repeat(111) })[0]?.field, "title");
  assert.equal(validateNeedSubmission({ slug: "invalid_slug" })[0]?.field, "slug");
  assert.equal(validateNeedSubmission({ description: "متن\u0000مخرب" })[0]?.field, "description");
});

test("limits tags and rejects duplicates", () => {
  assert.equal(validateNeedSubmission({ tags: Array.from({ length: 9 }, (_, index) => `برچسب ${index}`) })[0]?.field, "tags");
  assert.equal(validateNeedSubmission({ tags: ["تکراری", "تکراری"] })[0]?.field, "tags");
});

test("validates expected price and public reference links", () => {
  assert.equal(validateNeedSubmission({ expectedPrice: "۱۲۵۰۰۰ تومان" })[0]?.field, "expectedPrice");
  assert.equal(validateNeedSubmission({ demoUrl: "javascript:alert(1)" })[0]?.field, "demoUrl");
  assert.deepEqual(validateNeedSubmission({ expectedPrice: 125000, demoUrl: "https://example.com/demo" }), []);
});

test("preserves supported legacy current-solution and timeline formats", () => {
  assert.deepEqual(validateNeedSubmission({
    currentSolutions: [{ description: "راه‌حل فعلی کاربران" }],
    timelineSteps: [{ title: "ثبت نیاز", date: "شروع مسیر", status: "active" }, "مرحله بعد"],
  }), []);
});

test("rejects oversized current-solution and timeline collections", () => {
  assert.equal(validateNeedSubmission({ currentSolutions: Array.from({ length: 9 }, () => "راه‌حل") })[0]?.field, "currentSolutions");
  assert.equal(validateNeedSubmission({ timelineSteps: Array.from({ length: 11 }, () => "مرحله") })[0]?.field, "timelineSteps");
});
test("rejects coerced and malformed identifiers, urgency and workspace ids", () => {
  const cases: Array<{ input: Record<string, unknown>; field: string }> = [
    { input: { slug: 123 }, field: "slug" },
    { input: { slug: { toString: "not-a-slug" } }, field: "slug" },
    { input: { urgency: true }, field: "urgency" },
    { input: { urgency: { value: "high" } }, field: "urgency" },
    { input: { ownerWorkspaceId: "x".repeat(101) }, field: "ownerWorkspaceId" },
    { input: { ownerWorkspaceId: " workspace-1 " }, field: "ownerWorkspaceId" },
    { input: { ownerWorkspaceId: "workspace\\u0000id" }, field: "ownerWorkspaceId" },
  ];
  for (const item of cases) {
    assert.ok(validateNeedSubmission(item.input).some((issue) => issue.field === item.field), item.field);
  }
  assert.equal(validateNeedSubmission({ slug: "valid-need-1", urgency: "high", ownerWorkspaceId: "" }).length, 0);
});
